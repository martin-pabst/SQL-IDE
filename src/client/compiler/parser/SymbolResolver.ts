import type { ErrorLevel } from "../lexer/Lexer.js";
import { TextPosition, TokenType } from "../lexer/Token.js";
import { checkAlterTable, findTable, isIntegerType, isUnique } from "./AlterTableChecker.js";
import { AlterTableNode, CreateIndexNode, CreateTableNode, CreateViewNode, DeleteNode, DropIndexNode, DropTableNode, ForeignKeyInfo, InsertNode, NameWithPosition, TermNode, UpdateNode } from "./AST.js";
import { CreateTableMessages } from "./CreateTableMessages.js";
import { Module } from "./Module.js";
import { SQLStatement } from "./Parser.js";
import { getDateOrTimeHint, isDateOrTime, QueryResolver } from "./QueryResolver.js";
import { containsName, sameName } from "./SQLiteTableDefinition.js";
import { Column, Table } from "./SQLTable.js";
import { getAssignmentProblem, SQLDerivedType, SQLNumberEnumType, SQLTextEnumType, SQLType } from "./SQLTypes.js";
import { SymbolResolverMessages } from "./SymbolResolverMessages.js";
import { SymbolTable } from "./SymbolTable.js";
import { findTerm, removeBrackets } from "./TermTools.js";

/** Resolves all statements and checks everything that depends on the structure of the database. */
export class SymbolResolver extends QueryResolver {

    /** Names of indexes which are created by preceding statements */
    private pendingIndexes: string[] = [];

    start(module: Module) {
        this.module = module;
        this.symbolTableStack = [];
        this.errorList = [];
        this.pendingTables = [];
        this.pendingIndexes = [];

        module.mainSymbolTable = new SymbolTable(null, { column: 0, line: 0, length: 0 }, { column: 0, line: 100000, length: 0 })
        this.symbolTableStack.push(module.mainSymbolTable);

        for (let statement of this.module.sqlStatements) {
            let errorCount = this.errorList.length;
            this.edits = statement.edits;

            this.resolveStatement(statement);
            this.symbolTableStack.length = 1;

            // An incomplete statement leads to warnings which don't help.
            if (statement.hasSyntaxErrors) {
                this.errorList = this.errorList.filter((error, i) => i < errorCount || error.level == "error");
            }

            let errors = this.errorList.slice(errorCount);
            statement.firstError ??= errors.find(error => error.level == "error")?.text;
            statement.hasErrors ||= errors.some(error => error.level == "error");
            statement.hasWarnings ||= errors.some(error => error.level == "warning");
        }

        module.errors[2] = this.errorList;
    }

    private resolveStatement(statement: SQLStatement) {
        let node = statement.ast;
        switch (node?.type) {
            case TokenType.keywordSelect:
                this.resolveSelect(node, statement.resultTypes);
                break;
            case TokenType.keywordInsert:
                this.resolveInsert(node);
                break;
            case TokenType.keywordCreate:
                this.resolveCreateTable(node);
                break;
            case TokenType.keywordView:
                this.resolveCreateView(node);
                break;
            case TokenType.keywordIndex:
                this.resolveCreateIndex(node);
                break;
            case TokenType.keywordUpdate:
                this.resolveUpdate(node);
                break;
            case TokenType.keywordDelete:
                this.resolveDelete(node);
                break;
            case TokenType.keywordDrop:
                this.resolveDropTable(node);
                break;
            case TokenType.dropIndex:
                this.resolveDropIndex(node);
                break;
            case TokenType.keywordAlter:
                this.resolveAlterTable(node);
                break;
        }
    }

    private isPending(table: Table): boolean {
        return this.pendingTables.includes(table);
    }

    // drop

    private resolveDropTable(node: DropTableNode) {
        node.symbolTable = this.pushNewSymbolTable(node.position, node.endPosition);
        this.offerAllTables(node.symbolTable, node.position, node.endPosition);
        if (node.tableIdentifier == null) return;

        let table = this.findTable(node.tableIdentifier);
        if (table == null) {
            if (!node.ifExists) this.pushError(SymbolResolverMessages.TableUnknown(node.tableIdentifier), "error", node.tableIdentifierPosition);
            return;
        }

        if ((table.type == "view") != node.isView) {
            this.pushError(node.isView ? SymbolResolverMessages.UseDropTable(table.identifier) : SymbolResolverMessages.UseDropView(table.identifier),
                "error", node.tableIdentifierPosition);
        }
        this.pendingTables = this.pendingTables.filter(t => !sameName(t.identifier, node.tableIdentifier));
    }

    private resolveDropIndex(node: DropIndexNode) {
        let name = node.indexIdentifier.name;
        let exists = containsName(this.pendingIndexes, name)
            || this.databaseTool.databaseStructure?.tables.some(t => t.indexes?.some(i => sameName(i.name, name)));
        if (!exists && !node.ifExists) this.pushError(SymbolResolverMessages.IndexUnknown(name), "error", node.indexIdentifier.position);
    }

    // delete and update

    private resolveDelete(node: DeleteNode) {
        if (this.resolveTableOfWriteStatement(node) != null) this.resolveCondition(node.whereNode, "where");
    }

    /**
     * Makes the columns of the given table visible inside of a delete or update statement. All other tables are only
     * offered by the code completion at the position of the table identifier.
     */
    private resolveTableOfWriteStatement(node: DeleteNode | UpdateNode): Table | null {
        node.symbolTable = this.pushNewSymbolTable(node.position, node.endPosition);

        let tablePosition = node.tableIdentifierPosition;
        let tablesEnd = tablePosition == null ? node.endPosition
            : { line: tablePosition.line, column: tablePosition.column + tablePosition.length, length: 0 };
        this.offerAllTables(node.symbolTable, node.position, tablesEnd);

        if (node.tableIdentifier == null) return null;

        let table = this.findTable(node.tableIdentifier);
        if (table == null) {
            this.pushError(SymbolResolverMessages.TableUnknown(node.tableIdentifier), "error", node.tableIdentifierPosition);
            return null;
        }
        this.checkIsNoView(table, node.tableIdentifierPosition);

        let source = { name: node.alias ?? table.identifier, table: table };
        this.storeFromTable(source, tablePosition);
        this.storeColumns(this.getColumns(source));
        return table;
    }

    private checkIsNoView(table: Table, position: TextPosition) {
        if (table.type == "view") this.pushError(SymbolResolverMessages.ViewIsReadOnly(table.identifier), "error", position);
    }

    private resolveUpdate(node: UpdateNode) {
        let table = this.resolveTableOfWriteStatement(node);
        if (table == null) return;

        node.columnIdentifiers.forEach((name, i) => {
            let position = node.columnIdentifierPositions[i];
            let column = this.findColumn(table, name);
            if (column == null) {
                if (!table.isIncomplete) this.pushError(SymbolResolverMessages.NotAColumnOfTable(name, node.tableIdentifier), "error", position);
            } else if (containsName(node.columnIdentifiers.slice(0, i), name)) {
                this.pushError(SymbolResolverMessages.ColumnTwice(name), "error", position);
            }
            this.resolveValue(node.values[i], column, false);
        });

        this.resolveCondition(node.whereNode, "where");
    }

    private findColumn(table: Table, name: string): Column | undefined {
        return table.columns.find(c => c.identifier != null && sameName(c.identifier, name));
    }

    // Values of insert and update

    /** @param column null if the column is unknown */
    private resolveValue(value: TermNode, column: Column | null, canBeNull: boolean) {
        if (value == null) return;

        if (value.type == TokenType.keywordDefault) {
            if (column == null) return;
            // SQLite knows default only in "insert into ... default values"
            this.edits?.replace(value.position, value.position, column.defaultValue == null ? "null" : `(${column.defaultValue})`);
            if (column.defaultValue == null && column.notNull && !column.isAutoIncrement && !canBeNull) {
                this.pushError(SymbolResolverMessages.ColumnNeedsValue(column.identifier), "error", value.position);
            }
            return;
        }

        let errorCount = this.errorList.length;
        let type = this.resolveTerm(value);
        if (type == null || column?.type == null) {
            // insert into person(name) values (Anna)
            if (value.type == TokenType.identifier && column?.type != null && this.errorList.length > errorCount
                && ["text", "date", "time", "datetime"].includes(column.type.category) && !value.isDoubleQuoted) {
                this.errorList[errorCount].text += SymbolResolverMessages.SingleQuotesHint(value.identifier);
            }
            return;
        }

        if (this.isNull(value)) {
            let isNullable = column.isNullable && !column.notNull || column.isAutoIncrement || canBeNull;
            if (!isNullable) this.pushError(SymbolResolverMessages.ColumnNotNullable(column.identifier), "error", value.position);
            return;
        }

        let constant = removeBrackets(value);
        if (constant.type == TokenType.constantNode && constant.datatype == null) {
            this.checkConstant(constant.constant, this.getSourceText(constant.position) ?? "" + constant.constant, constant, type, column);
            return;
        }

        let problem = getAssignmentProblem(type, column.type);
        if (problem != null) {
            this.pushError(SymbolResolverMessages.AssignmentTypeMismatch(type.toString(), column.type.toString(), column.identifier), problem, value.position);
        }
    }

    /** 01234 for a constant with the value 1234 */
    private getSourceText(position: TextPosition): string | undefined {
        if (position.offset == null) return undefined;
        let tokens = this.module.tokenList;
        let min = 0;
        let max = tokens.length;
        while (min < max) {
            let middle = (min + max) >> 1;
            if (tokens[middle].position.offset < position.offset) min = middle + 1; else max = middle;
        }
        let text = "";
        for (; min < tokens.length && tokens[min].position.offset < position.endOffset; min++) text += tokens[min].raw;
        return text;
    }

    /** The value must also meet the check constraints which belong to the type of the column. */
    private checkConstant(value: any, text: string, node: TermNode, type: SQLType, column: Column) {
        let columnType = column.type;
        let position = node.position;

        let typeMismatch = () => SymbolResolverMessages.ValueTypeMismatch(text, type.toString(), columnType.toString(), column.identifier)
            + (isDateOrTime(columnType) ? getDateOrTimeHint(columnType) : "")
            + (columnType.category == "text" && type.isNumber() ? SymbolResolverMessages.SingleQuotesHint(text) : "");

        if (type.category == "text") {
            if (isDateOrTime(columnType)) {
                this.normalizeConstant(node, columnType, "error");
                return;
            }
            let baseType = columnType instanceof SQLDerivedType ? columnType.baseType : columnType;
            if (baseType instanceof SQLTextEnumType && baseType.values.length > 0 && !baseType.values.includes(value)) {
                this.pushError(SymbolResolverMessages.EnumValueUnknown(text, columnType.toString()), "error", position);
                return;
            }
            let maxLength = columnType instanceof SQLDerivedType && ["varchar", "char"].includes(baseType.getBaseTypeName())
                ? Math.max(columnType.parameterValues[0], 1) : Infinity;
            let length = Array.from("" + value).length;
            if (length > maxLength) {
                this.pushError(SymbolResolverMessages.TextTooLong(column.identifier, maxLength, length), "error", position);
                return;
            }
        }

        if (type.isNumber()) {
            if (columnType instanceof SQLNumberEnumType && columnType.values.length > 0 && !columnType.values.includes(Number(value))) {
                this.pushError(SymbolResolverMessages.EnumValueUnknown(text, columnType.toString()), "error", position);
                return;
            }
            if (columnType.category == "integer" && type.category == "float") {
                if (!Number.isInteger(Number(value))) this.pushError(SymbolResolverMessages.IntegerExpected(text, column.identifier), "error", position);
                return;
            }
            if (columnType.category == "boolean" && Number(value) != 0 && Number(value) != 1) {
                this.pushError(typeMismatch(), "error", position);
                return;
            }
        }

        let problem = isDateOrTime(columnType) ? "error" : getAssignmentProblem(type, columnType);
        if (problem != null) this.pushError(typeMismatch(), problem, position);
    }

    // insert

    private resolveInsert(node: InsertNode) {
        let symbolTable = this.pushNewSymbolTable(node.position, node.select?.position ?? node.endPosition);
        node.symbolTable = symbolTable;

        let tableCompletionTo = node.columnsPosition ?? node.valuesPosition ?? node.endPosition;
        this.module.addCompletionHint(node.position, tableCompletionTo, false, true, ["into", "values"]);
        this.offerAllTables(symbolTable, node.position, tableCompletionTo);

        let table: Table = null;
        if (node.table != null) {
            table = this.findTable(node.table.identifier) ?? null;
            node.table.table = table;
            if (table == null) {
                this.pushError(SymbolResolverMessages.TableDoesntExist(node.table.identifier), "error", node.table.position);
            } else {
                this.checkIsNoView(table, node.table.position);
                symbolTable.storeTableSymbols(table);
                this.module.addCompletionHint(tableCompletionTo, node.valuesPosition ?? node.endPosition, true, false, ["values"]);
            }
        }

        // The columns into which values are inserted, null if a column is unknown
        let columns: (Column | null)[] = [];
        if (table != null) {
            columns = node.columnList.length == 0 ? table.columns : node.columnList.map((columnNode, i) => {
                let column = this.findColumn(table, columnNode.identifier) ?? null;
                if (column == null && !table.isIncomplete) {
                    this.pushError(SymbolResolverMessages.TableHasNoColumn(table.identifier, columnNode.identifier), "error", columnNode.position);
                } else if (containsName(node.columnList.slice(0, i).map(c => c.identifier), columnNode.identifier)) {
                    this.pushError(SymbolResolverMessages.ColumnTwice(columnNode.identifier), "error", columnNode.position);
                }
                return column;
            });

            let hasDefaultValues = node.values.length == 0 && node.select == null && node.columnList.length == 0;
            if (node.columnList.length > 0 || hasDefaultValues) this.checkOmittedColumns(node, table, hasDefaultValues ? [] : columns);
        }
        let columnsAreKnown = table != null && !(table.isIncomplete && node.columnList.length == 0);

        // Neither the values nor the select statement can access the columns of the table into which the records are inserted.
        this.withHiddenSymbols(() => {
            for (let row of node.values) {
                if (columnsAreKnown && row.length != columns.length) {
                    this.pushError(SymbolResolverMessages.InsertValueCount(columns.length, row.length), "error", row[0].position);
                }
                let fits = row.length == columns.length;
                row.forEach((value, i) => this.resolveValue(value, fits ? columns[i] : null, node.replacesRecords));
            }
        });

        if (node.select != null) {
            this.symbolTableStack.pop();
            let selectTable = this.resolveSelect(node.select);
            this.symbolTableStack.push(symbolTable);
            if (columnsAreKnown && !selectTable.isIncomplete) this.checkSelectedColumns(node, columns, selectTable);
        }
    }

    private checkSelectedColumns(node: InsertNode, columns: (Column | null)[], selectTable: Table) {
        if (columns.length != selectTable.columns.length) {
            this.pushError(SymbolResolverMessages.InsertSelectColumnCount(columns.length, selectTable.columns.length), "error", node.position);
            return;
        }
        columns.forEach((column, i) => {
            let type = selectTable.columns[i].type;
            let problem = column?.type == null || type == null ? undefined : getAssignmentProblem(type, column.type);
            if (problem == null) return;
            let selectedTerm = node.select.columnList.length == columns.length ? node.select.columnList[i] : null;
            this.pushError(SymbolResolverMessages.InsertSelectTypeMismatch(type.toString(), i + 1, column.type.toString()), problem,
                selectedTerm?.position ?? node.position);
        });
    }

    /** Columns with "not null" but without default value need a value. */
    private checkOmittedColumns(node: InsertNode, table: Table, columns: (Column | null)[]) {
        if (node.replacesRecords) return;
        for (let column of table.columns) {
            if (columns.includes(column) || !column.notNull || column.isAutoIncrement || column.defaultValue != null) continue;
            // SQLite assigns a value to a primary key of type integer
            if (column.isPrimaryKey && column.type?.getBaseTypeName() == "integer" && table.primaryKey.length <= 1) continue;
            this.pushError(SymbolResolverMessages.ColumnNeedsValue(column.identifier), "error", node.table.position);
        }
    }

    // alter table

    private resolveAlterTable(node: AlterTableNode) {
        node.symbolTable = this.pushNewSymbolTable(node.position, node.endPosition);
        this.offerAllTables(node.symbolTable, node.position, node.endPosition);
        if (node.tableIdentifier == null) return;

        let table = this.findTable(node.tableIdentifier);
        if (table != null && this.isPending(table)) {
            // The table doesn't exist yet, so the statement can only be checked right before its execution.
            table.isIncomplete = true;
            let action = node.actions[0];
            if (action?.kind == "renameTable") this.addPendingTable(action.newName.name, null);
            return;
        }

        for (let problem of checkAlterTable(node, this.databaseTool.databaseStructure)) {
            this.pushError(problem.text, problem.level, problem.position);
        }
    }

    // create

    private addPendingTable(name: string, table: Table | null, type: "table" | "view" = "table") {
        if (table == null) {
            table = new Table(name);
            table.isIncomplete = true;
        }
        table.identifier = name;
        table.type = type;
        table.size = 0;
        this.pendingTables.push(table);
    }

    /** Only an information because scripts usually remain in the editor after they have been executed. */
    private checkNewName(name: string, ifNotExists: boolean, position: TextPosition) {
        let table = this.findTable(name);
        if (table != null && !ifNotExists) this.pushError(SymbolResolverMessages.NameExists(name, table.type == "view"), "info", position);
    }

    private resolveCreateTable(node: CreateTableNode) {
        node.symbolTable = this.pushNewSymbolTable(node.position, node.endPosition);
        this.offerAllTables(node.symbolTable, node.position, node.endPosition);
        if (node.identifier == "") return;
        this.checkNewName(node.identifier, node.ifNotExists, node.position);

        if (node.asSelect != null) {
            let result = this.resolveSelect(node.asSelect);
            this.addPendingTable(node.identifier, this.makeTable(node.identifier, result));
            return;
        }

        let thisTable: Table = new Table(node.identifier);
        let primaryKey = node.combinedPrimaryKeyColumns.length > 0 ? node.combinedPrimaryKeyColumns
            : node.columnList.filter(c => c.isPrimary || c.isAutoIncrement).map(c => c.identifier);
        thisTable.primaryKey = primaryKey;
        thisTable.columns = node.columnList.map(c => {
            let type: SQLType = c.baseType != null && c.parameters?.length > 0 ? new SQLDerivedType(c.baseType, c.parameters) : c.baseType;
            let isPrimaryKey = containsName(primaryKey, c.identifier);
            let column = new Column(c.identifier, type, thisTable, isPrimaryKey, !isPrimaryKey, c.defaultValue ?? null, c.isAutoIncrement);
            column.notNull = c.notNull;
            return column;
        });
        thisTable.isIncomplete = node.columnList.some(c => c.baseType == null) || node.columnList.length == 0;

        this.symbolTableStack[this.symbolTableStack.length - 1].childSymbolTables[0]?.storeTableSymbols(thisTable);

        node.columnList.forEach((column, i) => {
            if (containsName(node.columnList.slice(0, i).map(c => c.identifier), column.identifier)) {
                this.pushError(SymbolResolverMessages.ColumnIdentifierTwice(column.identifier), "error", column.position);
            }
            if (column.isAutoIncrement && column.baseType != null && !isIntegerType(column.baseType)) {
                this.pushError(CreateTableMessages.AutoincrementNeedsInteger(column.identifier), "error", column.position);
            }
        });

        let checkColumns = (columns: NameWithPosition[]) => {
            let areKnown = true;
            for (let { name, position } of columns) {
                if (this.findColumn(thisTable, name) != null) continue;
                this.pushError(SymbolResolverMessages.TableHasNoColumn(node.identifier, name), "error", position);
                areKnown = false;
            }
            return areKnown;
        }

        checkColumns(node.keyColumns);
        for (let column of node.columnList) {
            if (column.foreignKeyInfo != null) this.checkForeignKey(node, thisTable, column.foreignKeyInfo);
        }
        for (let fki of node.foreignKeyInfoList) {
            if (checkColumns(fki.columns)) this.checkForeignKey(node, thisTable, fki);
        }

        this.resolveChecks(node, thisTable);

        this.addPendingTable(node.identifier, thisTable);
    }

    /** Check constraints can only access the columns of the table itself. */
    private resolveChecks(node: CreateTableNode, table: Table) {
        this.withHiddenSymbols(() => {
            // This symbol table isn't used by the code completion.
            this.symbolTableStack.push(new SymbolTable(null, node.position, node.endPosition));
            let source = { name: table.identifier, table: table };
            this.storeFromTable(source, node.position);
            this.storeColumns(this.getColumns(source));

            for (let check of [...node.checks, ...node.columnList.flatMap(c => c.checks ?? [])]) {
                this.resolveCondition(check.term, "check");
                let subquery = findTerm(check.term, t => t.type == TokenType.keywordSelect || t.type == TokenType.keywordExists);
                if (subquery != null) this.pushError(CreateTableMessages.SubqueryInCheck(), "error", subquery.position);
            }

            this.symbolTableStack.pop();
        });
    }

    private checkForeignKey(node: CreateTableNode, thisTable: Table, fki: ForeignKeyInfo) {
        if (!fki.referencesTable || fki.referencesColumns == null) return;      // the parser has already reported an error

        let isThisTable = sameName(fki.referencesTable, node.identifier);
        let table = isThisTable ? thisTable : this.findTable(fki.referencesTable);
        if (table == null) {
            let isCreatedLater = this.module.sqlStatements.some(s => s.ast?.type == TokenType.keywordCreate && sameName(s.ast.identifier, fki.referencesTable));
            if (!isCreatedLater) this.pushError(CreateTableMessages.ReferencedTableUnknown(fki.referencesTable), "warning", fki.referencesPosition);
            return;
        }
        if (table.isIncomplete) return;

        let referencedNames = fki.referencesColumns.map(c => c.name);
        if (referencedNames.length == 0) {
            referencedNames = table.primaryKey;
            if (referencedNames.length == 0) {
                this.pushError(CreateTableMessages.ReferencedTableHasNoPrimaryKey(table.identifier), "error", fki.referencesPosition);
                return;
            }
            if (referencedNames.length != fki.columns.length) {
                this.pushError(CreateTableMessages.PrimaryKeyColumnCount(table.identifier, referencedNames, fki.columns.length), "error", fki.referencesPosition);
                return;
            }
        }

        let referencedColumns = referencedNames.map(name => this.findColumn(table, name));
        let unknown = referencedColumns.findIndex(c => c == null);
        if (unknown >= 0) {
            this.pushError(SymbolResolverMessages.TableHasNoColumn(table.identifier, referencedNames[unknown]), "error", fki.referencesColumns[unknown].position);
            return;
        }

        let isPrimaryKey = this.isSameKey(table.primaryKey, referencedNames);
        if (!isPrimaryKey) {
            // Standard SQL allows references to unique columns, too.
            let level: ErrorLevel = this.isUniqueKey(node, table, isThisTable, referencedNames) ? "info" : "warning";
            this.pushError(referencedColumns.length == 1 ? SymbolResolverMessages.ReferencedColumnNotPrimaryKey(table.identifier, referencedNames[0])
                : CreateTableMessages.ReferencedColumnsNotPrimaryKey(table.identifier, referencedNames), level, fki.referencesPosition);
        }

        fki.columns.forEach((fkColumn, i) => {
            let type = this.findColumn(thisTable, fkColumn.name)?.type;
            let referencedType = referencedColumns[i]?.type;
            if (type == null || referencedType == null) return;
            if (!referencedType.canCastTo(type)) {
                this.pushError(SymbolResolverMessages.ForeignKeyTypeMismatch(type.toString(), fkColumn.name,
                    referencedType.toString(), table.identifier, referencedColumns[i].identifier), "error", fki.referencesPosition);
            }
        });
    }

    private isSameKey(key1: string[], key2: string[]): boolean {
        return key1.length == key2.length && key2.every(name => containsName(key1, name));
    }

    /** Is there a unique constraint for these columns? */
    private isUniqueKey(node: CreateTableNode, table: Table, isThisTable: boolean, columns: string[]): boolean {
        let createTableNode = isThisTable ? node
            : <CreateTableNode>this.module.sqlStatements.find(s => s.ast?.type == TokenType.keywordCreate && sameName(s.ast.identifier, table.identifier))?.ast;
        if (this.isPending(table) || isThisTable) {
            return createTableNode == null || createTableNode.uniqueConstraints.some(u => this.isSameKey(u.columns, columns))
                || createTableNode.columnList.some(c => c.isUnique && this.isSameKey([c.identifier], columns));
        }

        let structure = findTable(this.databaseTool.databaseStructure, table.identifier);
        return structure?.completeSQL != null && isUnique(structure, columns);
    }

    private resolveCreateView(node: CreateViewNode) {
        node.symbolTable = this.pushNewSymbolTable(node.position, node.endPosition);
        this.checkNewName(node.identifier, node.ifNotExists, node.identifierPosition);

        let result = this.resolveSelect(node.selectStatement);
        let names = node.columnIdentifierList;
        if (names.length > 0 && names.length != result.columns.length && !result.isIncomplete) {
            this.pushError(SymbolResolverMessages.NamedColumnCount(node.identifier, names.length, result.columns.length), "error", node.identifierPosition);
        }
        this.addPendingTable(node.identifier, this.makeTable(node.identifier, result, names), "view");
    }

    private resolveCreateIndex(node: CreateIndexNode) {
        node.symbolTable = this.pushNewSymbolTable(node.position, node.endPosition);
        this.offerAllTables(node.symbolTable, node.position, node.endPosition);

        let name = node.indexIdentifier.name;
        if (!node.ifNotExists && this.databaseTool.databaseStructure?.tables.some(t => t.indexes?.some(i => sameName(i.name, name)))) {
            this.pushError(SymbolResolverMessages.IndexExists(name), "info", node.indexIdentifier.position);
        }
        this.pendingIndexes.push(name);

        let table = this.findTable(node.tableIdentifier.name);
        if (table == null) {
            this.pushError(SymbolResolverMessages.TableUnknown(node.tableIdentifier.name), "error", node.tableIdentifier.position);
            return;
        }
        if (table.type == "view") {
            this.pushError(SymbolResolverMessages.ViewIsReadOnly(table.identifier), "error", node.tableIdentifier.position);
            return;
        }
        for (let column of node.columns) {
            if (this.findColumn(table, column.name) == null && !table.isIncomplete) {
                this.pushError(SymbolResolverMessages.TableHasNoColumn(table.identifier, column.name), "error", column.position);
            }
        }
    }

}
