import { DatabaseTool } from "../../sqljs-worker/DatabaseTools.js";
import { isDate, isDateTime, isTime } from "../../../tools/StringTools.js";
import { Error, ErrorLevel } from "../lexer/Lexer.js";
import { TextPosition, TokenType, TokenTypeReadable } from "../lexer/Token.js";
import { checkAlterTable, findTable } from "./AlterTableChecker.js";
import { AlterTableNode, BinaryOpNode, ColumnNode, CreateTableNode, CreateViewNode, DeleteNode, DotNode, DropTableNode, ForeignKeyInfo, GroupByNode, IdentifierNode, InsertNode, MethodcallNode, SelectNode, TableOrSubqueryNode, TermNode, UpdateNode } from "./AST.js";
import { CreateTableMessages } from "./CreateTableMessages.js";
import { Module } from "./Module.js";
import { isAggregateFunction, SQLMethodStore } from "./SQLMethods.js";
import { Column, Table } from "./SQLTable.js";
import { containsName, sameName } from "./SQLiteTableDefinition.js";
import { SQLBaseType, SQLType } from "./SQLTypes.js";
import { SymbolTable } from "./SymbolTable.js";
import type { TimeSums } from "./TimeSumTranslator.js";
import type { SettingsStore } from "../../settings/SettingsStore.js";


export class SymbolResolver {

    symbolTableStack: SymbolTable[] = [];
    errorList: Error[];
    module: Module;
    databaseTool: DatabaseTool;
    tables: Table[];
    settings: SettingsStore;
    timeSums: TimeSums;     // of the current statement

    constructor(databaseTool: DatabaseTool, settings: SettingsStore) {
        this.databaseTool = databaseTool;
        this.settings = settings;
        this.tables = Table.fromTableStructureList(databaseTool.databaseStructure?.tables);
    }

    start(module: Module) {
        this.module = module;
        this.symbolTableStack = [];
        this.errorList = [];

        module.mainSymbolTable = new SymbolTable(null, { column: 0, line: 0, length: 0 }, { column: 0, line: 100000, length: 0 })

        this.symbolTableStack.push(module.mainSymbolTable);

        for (let statement of this.module.sqlStatements) {

            let errorsBeforeStatement = this.errorList.length;

            let astNode = statement.ast;
            if (astNode == null) continue;

            this.timeSums = { calls: [], unnamedColumns: [] };
            statement.timeSums = this.timeSums;

            switch (astNode.type) {
                case TokenType.keywordSelect:
                    this.resolveSelect(astNode, statement.resultTypes);
                    this.symbolTableStack.pop();
                    break;
                case TokenType.keywordInsert:
                    this.resolveInsert(astNode);
                    this.symbolTableStack.pop();
                    break;
                case TokenType.keywordCreate:
                    this.resolveCreateTable(astNode);
                    this.symbolTableStack.pop();
                    break;
                case TokenType.keywordUpdate:
                    this.resolveUpdate(astNode);
                    this.symbolTableStack.pop();
                    break;
                case TokenType.keywordDelete:
                    this.resolveDelete(astNode);
                    this.symbolTableStack.pop();
                    break;
                case TokenType.keywordDrop:
                    this.resolveDropTable(astNode);
                    this.symbolTableStack.pop();
                    break;
                case TokenType.keywordAlter:
                    this.resolveAlterTable(astNode)
                    this.symbolTableStack.pop();
                    break;
                case TokenType.keywordView:
                    this.resolveCreateView(astNode);
                    this.symbolTableStack.pop();

                default:
                    break;
            }

            statement.hasErrors = statement.hasErrors
                || this.errorList.slice(errorsBeforeStatement).some(error => error.level == "error");

        }

        module.errors[2] = this.errorList;

    }

    pushError(text: string, errorLevel: ErrorLevel = "error", position: TextPosition) {
        // if (position == null) position = Object.assign({}, this.position);
        this.errorList.push({
            text: text,
            position: position,
            level: errorLevel
        });
    }


    getCurrentSymbolTable(): SymbolTable {
        return this.symbolTableStack[this.symbolTableStack.length - 1];
    }

    pushNewSymbolTable(positionFrom: TextPosition, positionTo: TextPosition): SymbolTable {
        if (positionTo == null) {
            positionTo = {
                line: 100000,
                column: 1,
                length: 1
            }
        };
        let st: SymbolTable = new SymbolTable(this.getCurrentSymbolTable(), positionFrom, positionTo);
        this.symbolTableStack.push(st);
        return st;
    }

    /** Resolves a select statement inside of another statement. Its tables aren't visible outside of it. */
    resolveSubquery(selectNode: SelectNode): Table {
        let stackSize = this.symbolTableStack.length;
        let table = this.resolveSelect(selectNode, []);
        this.symbolTableStack.length = stackSize;
        return table;
    }

    resolveSelect(selectNode: SelectNode, resultTypes: SQLType[]): Table {
        let resultTable: Table = new Table(null);

        selectNode.symbolTable = this.pushNewSymbolTable(selectNode.position, selectNode.symbolTableEndPosition);

        // From
        let joinedTables: Table[] = [];
        this.resolveTableOrSubQuery(selectNode.fromNode, joinedTables);
        if (selectNode.fromStartPosition != null) {
            let fromSymbolTable = new SymbolTable(this.getCurrentSymbolTable(), selectNode.fromStartPosition, selectNode.fromEndPosition);
            fromSymbolTable.extractDatabaseStructure(this.databaseTool.databaseStructure);
        }
        if (selectNode.fromNode == null) {
            selectNode.symbolTable.fromIsMissing = true;
            // Code completion offers the columns of all tables. (They aren't stored in selectNode.symbolTable because
            // identifiers which occur in several tables would be ambiguous.)
            new SymbolTable(selectNode.symbolTable, selectNode.position, selectNode.fromStartPosition ?? selectNode.symbolTableEndPosition)
                .extractDatabaseStructure(this.databaseTool.databaseStructure);
        }

        // The types of the terms in having and order by are needed to translate sums of time values. This has to be done
        // before aliases are stored: aggregate functions refer to columns of the tables.
        this.resolveTermWithoutErrors(selectNode.groupByNode?.having);
        for (let orderByNode of selectNode.orderByNode ?? []) this.resolveTermWithoutErrors(orderByNode.column);

        // Column list
        for (let columnNode of selectNode.columnList) {
            if (columnNode.type == TokenType.allColumns) {
                for (let table of joinedTables) {
                    for (let column of table.columns) {
                        let c: Column = new Column(column.identifier, column.type, resultTable, false, true, column.defaultValue, column.isAutoIncrement);
                        resultTable.columns.push(c);
                        resultTypes.push(column.type)
                    }
                }
            } else {
                let timeSumsBefore = this.timeSums.calls.length;
                this.resolveTerm(columnNode.term);
                if (columnNode.alias == null && this.timeSums.calls.length > timeSumsBefore) this.timeSums.unnamedColumns.push(columnNode);

                let c1: Column = new Column(columnNode.alias ?? this.getImplicitColumnName(columnNode.term), columnNode.term.sqlType, resultTable, false, true, null, false);
                resultTable.columns.push(c1);
                resultTypes.push(columnNode.term.sqlType);
                
                if (columnNode.alias != null) {
                    selectNode.symbolTable.storeSymbol({
                        identifier: c1.identifier,
                        posOfDefinition: columnNode.term.position,
                        referencedOnPositions: [],
                        column: c1,
                        isColumnAlias: true
                    })
                }
            }
        }

        // where...
        if (selectNode.whereNode != null) {
            let whereType = this.resolveTerm(selectNode.whereNode);
            if (whereType != null && whereType.getBaseTypeName() != "boolean") {
                this.pushError("Das Ergebnis des where-Teils einer select-Anweisung muss vom Typ boolean sein.", "error", selectNode.whereNode.position);
            }
        }

        // Check this before union, because the symbol table is popped there.
        this.checkColumnsAgainstGroupBy(selectNode);

        // TODO: order by

        if(selectNode.union != null){
            this.symbolTableStack.pop();
            let secondTable = this.resolveSelect(selectNode.union, []);
            if(secondTable.columns.length != resultTable.columns.length){
                this.pushError("Die select-Anweisungen links und rechts vom Schlüsselwort 'union' müssen dieselbe Anzahl von Spalten besitzen.", "error", selectNode.symbolTableEndPosition);
            }
        }

        return resultTable;
    }

    /**
     * If a select statement has a group by clause or aggregate functions, then outside of aggregate functions its
     * columns may only refer to columns (or terms) which are part of the group by clause.
     */
    checkColumnsAgainstGroupBy(selectNode: SelectNode) {
        if (selectNode.groupByNode == null && !selectNode.hasAggregateFunctions) return;

        let groupBySetting = this.settings.getValue("compiler.errors.correctGroupByAttributes");
        let groupByErrorLevel: ErrorLevel | null = groupBySetting == "warning"
            ? "warning"
            : groupBySetting == "none" ? null : "error";
        if (groupByErrorLevel == null) return;

        let fromTables = this.getFromTables(selectNode.fromNode);

        // Columns of the result table, * is replaced by the columns of the tables
        let resultColumns: { node: ColumnNode, term: TermNode }[] = [];
        for (let columnNode of selectNode.columnList) {
            if (columnNode.type == TokenType.allColumns) {
                for (let column of fromTables.flatMap(ft => ft.table.columns)) {
                    resultColumns.push({
                        node: columnNode,
                        term: { type: TokenType.identifier, identifier: column.identifier, position: columnNode.position }
                    });
                }
            } else {
                resultColumns.push({ node: columnNode, term: columnNode.term });
            }
        }

        let groupByTerms: TermNode[] = [];
        for (let term of selectNode.groupByNode?.columnList ?? []) {
            if (term == null) continue;     // group by *
            groupByTerms.push(term);

            if (term.type == TokenType.dot) {
                this.resolveDot(term);
            } else if (term.type == TokenType.identifier) {
                // group by <alias>; columns of the tables take precedence over aliases
                let identifier = term.identifier.toLowerCase();
                if (!fromTables.some(ft => this.hasColumn(ft.table, identifier))) {
                    let aliasColumn = selectNode.columnList.find(c => c.alias?.toLowerCase() == identifier);
                    if (aliasColumn != null) groupByTerms.push(aliasColumn.term);
                }
            } else if (term.type == TokenType.constantNode && term.constantType == TokenType.integerConstant) {
                // group by <number of column>
                let resultColumn = resultColumns[Number(term.constant) - 1];
                if (resultColumn != null) groupByTerms.push(resultColumn.term);
            }
        }

        let columnsWithError: Set<ColumnNode> = new Set();
        for (let { node, term } of resultColumns) {
            if (columnsWithError.has(node)) continue;   // at most one error for *

            let ungroupedColumn = this.findUngroupedColumn(term, groupByTerms, fromTables);
            if (ungroupedColumn == null) continue;

            columnsWithError.add(node);
            if (selectNode.groupByNode != null) {
                this.pushError("Die Spalte " + this.getColumnIdentifier(ungroupedColumn) + " ist in der GROUP BY-Klausel nicht enthalten.", groupByErrorLevel, ungroupedColumn.position);
            } else {
                this.pushError("Die Spalten der Ergebnistabelle einer select-Anweisung mit Aggregatfunktionen müssen in der GROUP BY-Klausel enthalten sein.", groupByErrorLevel, ungroupedColumn.position);
            }
        }
    }

    /** Tables of the from clause with the name (alias) by which they are accessible */
    private getFromTables(node: TableOrSubqueryNode): { name: string, table: Table }[] {
        switch (node?.type) {
            case TokenType.table:
                let table = this.tables.find(t => t.identifier.toLowerCase() == node.identifier.toLowerCase());
                return table == null ? [] : [{ name: (node.alias ?? node.identifier).toLowerCase(), table: table }];
            case TokenType.keywordJoin:
                return this.getFromTables(node.firstOperand).concat(this.getFromTables(node.secondOperand));
            case TokenType.subquery:
                return node.table == null ? [] : [{ name: node.alias?.toLowerCase(), table: node.table }];
            default:
                return [];
        }
    }

    private hasColumn(table: Table, identifier: string): boolean {
        return table.columns.some(c => c.identifier?.toLowerCase() == identifier?.toLowerCase());
    }

    /** Name of a result column without alias: name of the selected column or undefined if the term is more complex */
    private getImplicitColumnName(term: TermNode): string | undefined {
        while (term?.type == TokenType.rightBracket) term = term.termInsideBrackets;
        return term?.type == TokenType.identifier || term?.type == TokenType.dot ? this.getColumnIdentifier(term) : undefined;
    }

    private getColumnIdentifier(node: IdentifierNode | DotNode): string {
        return node.type == TokenType.dot ? node.identifierRight.identifier : node.identifier;
    }

    /** Returns the first column inside of term which is neither grouped nor parameter of an aggregate function. */
    private findUngroupedColumn(term: TermNode, groupByTerms: TermNode[], fromTables: { name: string, table: Table }[]): IdentifierNode | DotNode | null {
        if (term == null || groupByTerms.some(groupByTerm => this.isSameTerm(term, groupByTerm))) return null;

        let operands: TermNode[] = [];

        switch (term.type) {
            // Unknown columns are reported elsewhere, columns of an outer select statement are constant here.
            case TokenType.identifier:
                return fromTables.some(ft => this.hasColumn(ft.table, term.identifier)) ? term : null;
            case TokenType.dot:
                let tableName = term.identifierLeft.identifier.toLowerCase();
                return fromTables.some(ft => ft.name == tableName && this.hasColumn(ft.table, term.identifierRight.identifier)) ? term : null;
            case TokenType.callMethod:
                if (!isAggregateFunction(term.identifier)) operands = term.operands;
                break;
            case TokenType.binaryOp:
                operands = [term.firstOperand, term.secondOperand];
                break;
            case TokenType.keywordBetween:
                operands = [term.firstOperand, term.secondOperand, term.thirdOperand];
                break;
            case TokenType.unaryOp:
                operands = [term.operand];
                break;
            case TokenType.rightBracket:
                operands = [term.termInsideBrackets];
                break;
        }

        for (let operand of operands) {
            let column = this.findUngroupedColumn(operand, groupByTerms, fromTables);
            if (column != null) return column;
        }
        return null;
    }

    /** Compares terms regardless of case, brackets and table names (t.a is considered to be the same as a). */
    private isSameTerm(term1: TermNode, term2: TermNode): boolean {
        while (term1?.type == TokenType.rightBracket) term1 = term1.termInsideBrackets;
        while (term2?.type == TokenType.rightBracket) term2 = term2.termInsideBrackets;
        if (term1 == null || term2 == null) return false;

        if (term1.type == TokenType.identifier || term1.type == TokenType.dot) {
            return (term2.type == TokenType.identifier || term2.type == TokenType.dot)
                && this.getColumnIdentifier(term1)?.toLowerCase() == this.getColumnIdentifier(term2)?.toLowerCase();
        }
        if (term1.type == TokenType.constantNode && term2.type == TokenType.constantNode) {
            return term1.constantType == term2.constantType && term1.constant == term2.constant;
        }
        if (term1.type == TokenType.callMethod && term2.type == TokenType.callMethod) {
            let operands2 = term2.operands;
            return term1.identifier.toLowerCase() == term2.identifier.toLowerCase()
                && term1.operands.length == operands2.length
                && term1.operands.every((operand, i) => this.isSameTerm(operand, operands2[i]));
        }
        if (term1.type == TokenType.binaryOp && term2.type == TokenType.binaryOp) {
            return term1.operator == term2.operator && this.isSameTerm(term1.firstOperand, term2.firstOperand)
                && this.isSameTerm(term1.secondOperand, term2.secondOperand);
        }
        if (term1.type == TokenType.unaryOp && term2.type == TokenType.unaryOp) {
            return term1.operator == term2.operator && this.isSameTerm(term1.operand, term2.operand);
        }
        return false;
    }

    resolveDropTable(node: DropTableNode) {
        node.symbolTable = this.pushNewSymbolTable(node.position, node.endPosition);
        node.symbolTable.extractDatabaseStructure(this.databaseTool.databaseStructure);

        if (node.tableIdentifier == null) return;

        if (!node.ifExists) {
            let table = node.symbolTable.findTable(node.tableIdentifier);
            if (table == null) this.pushError("Die Tabelle " + node.tableIdentifier + " ist nicht bekannt.", "error", node.tableIdentifierPosition);
        }

    }

    resolveDelete(node: DeleteNode) {
        let table = this.resolveTableOfWriteStatement(node);
        if (table != null) this.resolveTerm(node.whereNode);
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
        new SymbolTable(node.symbolTable, node.position, tablesEnd).extractDatabaseStructure(this.databaseTool.databaseStructure);

        if (node.tableIdentifier == null) return null;

        let table = this.tables.find(t => t.identifier.toLowerCase() == node.tableIdentifier.toLowerCase());
        if (table == null) {
            this.pushError("Die Tabelle " + node.tableIdentifier + " ist nicht bekannt.", "error", node.tableIdentifierPosition);
            return null;
        }

        node.symbolTable.storeTableSymbols(table);
        return table;
    }


    resolveAlterTable(node: AlterTableNode) {
        node.symbolTable = this.pushNewSymbolTable(node.position, node.endPosition);
        node.symbolTable.extractDatabaseStructure(this.databaseTool.databaseStructure);

        if (node.tableIdentifier == null) {
            return;
        }

        for (let problem of checkAlterTable(node, this.databaseTool.databaseStructure)) {
            this.pushError(problem.text, problem.level, problem.position);
        }
    }

    resolveUpdate(node: UpdateNode) {
        let table = this.resolveTableOfWriteStatement(node);
        if (table == null) return;

        for (let i = 0; i < node.columnIdentifiers.length; i++) {
            let ci = node.columnIdentifiers[i];
            if (ci == null) continue;

            if (!table.columns.some(c => c.identifier == ci)) {
                this.pushError(ci + " ist kein Bezeichner einer Spalte der Tabelle " + node.tableIdentifier + ".", "error", node.columnIdentifierPositions[i]);
            }

            this.resolveTerm(node.values[i]);
        }

        this.resolveTerm(node.whereNode);
    }



    resolveCreateTable(createTableNode: CreateTableNode) {

        createTableNode.symbolTable = this.pushNewSymbolTable(createTableNode.position, createTableNode.endPosition);
        createTableNode.symbolTable.extractDatabaseStructure(this.databaseTool.databaseStructure);

        let thisTable: Table = {
            identifier: createTableNode.identifier,
            columns: null,
            size: 0,
            type: "table"
        }

        thisTable.columns = createTableNode.columnList.map(c => {
            return {
                identifier: c.identifier,
                isNullable: false,
                isPrimaryKey: c.isPrimary || containsName(createTableNode.combinedPrimaryKeyColumns, c.identifier),
                isAutoIncrement: c.isAutoIncrement,
                notNull: false,
                references: null,
                table: thisTable,
                type: c.baseType,
                defaultValue: c.defaultValue
            }
        });

        createTableNode.symbolTable.storeTableSymbols(thisTable);

        for (let columnNode of createTableNode.columnList) {
            if (createTableNode.columnList.filter(c => c.identifier.toLocaleLowerCase() == columnNode.identifier.toLocaleLowerCase()).length > 1) {
                this.pushError("Der Spaltenbezeichner " + columnNode.identifier + " darf in einer Tabelle nur ein einziges Mal verwendet werden", "error", columnNode.position);
            }

            if (columnNode.foreignKeyInfo != null) this.checkForeignKey(createTableNode, columnNode.foreignKeyInfo);
        }

        for (let fki of createTableNode.foreignKeyInfoList) this.checkForeignKey(createTableNode, fki);

    }

    private checkForeignKey(createTableNode: CreateTableNode, fki: ForeignKeyInfo) {
        let tables = this.getCurrentSymbolTable().findTables(fki.referencesTable);
        if (tables.length != 1) return;
        let table = tables[0].table;

        if (fki.referencesColumns == null) return;      // the parser has already reported an error
        let referencedNames = fki.referencesColumns.map(c => c.name);
        if (referencedNames.length == 0) {
            referencedNames = this.getPrimaryKey(table, createTableNode);
            if (referencedNames.length == 0) {
                this.pushError(CreateTableMessages.ReferencedTableHasNoPrimaryKey(table.identifier), "error", fki.referencesPosition);
                return;
            }
            if (referencedNames.length != fki.columns.length) {
                this.pushError(CreateTableMessages.PrimaryKeyColumnCount(table.identifier, referencedNames, fki.columns.length), "error", fki.referencesPosition);
                return;
            }
        }

        let referencedColumns = referencedNames.map(name => table.columns.find(c => sameName(c.identifier, name)));
        if (referencedColumns.some(c => c?.type == null)) return;

        if (referencedColumns.length == 1) {
            if (!referencedColumns[0].isPrimaryKey) {
                this.pushError("Die referenzierte Spalte " + fki.referencesTable + "." + referencedNames[0] + " ist kein Primärschlüssel.", "warning", fki.referencesPosition);
            }
        } else if (table.columns.some(c => !c.isPrimaryKey == referencedColumns.includes(c))) {
            this.pushError(CreateTableMessages.ReferencedColumnsNotPrimaryKey(table.identifier, referencedColumns.map(c => c.identifier)), "warning", fki.referencesPosition);
        }

        fki.columns.forEach((fkColumn, i) => {
            let columnNode = createTableNode.columnList.find(cn => sameName(cn.identifier, fkColumn.name));
            let column = referencedColumns[i];
            if (columnNode?.baseType == null || column == null) return;
            if (!column.type.canCastTo(columnNode.baseType)) {
                this.pushError("Der Datentyp " + columnNode.baseType.toString() + " der Spalte " + columnNode.identifier +
                    " kann nicht in den Datentyp " + column.type.toString() + " der referenzierten Spalte " + table.identifier + "." +
                    column.identifier + " umgewandelt werden.", "error", fki.referencesPosition);
            }
        });
    }

    /** Names of the columns in the order of the primary key's definition. The table may be the one which is just being created. */
    private getPrimaryKey(table: Table, createTableNode: CreateTableNode): string[] {
        if (!sameName(table.identifier, createTableNode.identifier)) {
            return findTable(this.databaseTool.databaseStructure, table.identifier)?.primaryKey ?? [];
        }
        if (createTableNode.combinedPrimaryKeyColumns.length > 0) return createTableNode.combinedPrimaryKeyColumns;
        return createTableNode.columnList.filter(c => c.isPrimary).map(c => c.identifier);
    }

    resolveTableOrSubQuery(tosNode: TableOrSubqueryNode, joinedTables: Table[]) {
        if (tosNode == null) return;

        switch (tosNode.type) {
            case TokenType.table:
                let tableList = this.tables.filter(t => t.identifier.toLowerCase() == tosNode.identifier.toLowerCase());
                if (tableList.length == 0) {
                    this.pushError(tosNode.identifier + " ist nicht der Name einer Tabelle.", "error", tosNode.position);
                } else if (tableList.length > 1) {
                    this.pushError("Der Bezeichner " + tosNode.identifier + " ist hier nicht eindeutig.", "error", tosNode.position);
                } else {
                    let table: Table = tableList[0];
                    joinedTables.push(table);
                    this.storeTableIntoSymbolTable(table, tosNode.position, tosNode.alias);
                }

                break;

            case TokenType.keywordJoin:
                this.resolveTableOrSubQuery(tosNode.firstOperand, joinedTables);
                this.resolveTableOrSubQuery(tosNode.secondOperand, joinedTables);
                break;

            case TokenType.subquery:
                tosNode.table = this.resolveSubquery(tosNode.query);
                joinedTables.push(tosNode.table);
                if (tosNode.alias != null) tosNode.table.identifier = tosNode.alias;
                this.storeTableIntoSymbolTable(tosNode.table, tosNode.position);
                break;

            default:
                break;
        }
    }

    storeTableIntoSymbolTable(table: Table, position: TextPosition, alias?: string) {
        let symbolTable = this.getCurrentSymbolTable();
        let tableName = alias ?? table.identifier;
        if (tableName != null) {    // subqueries may have no name
            symbolTable.storeSymbol({
                identifier: tableName.toLowerCase(),
                posOfDefinition: position,
                table: table,
                referencedOnPositions: []
            });
        }
        for (let column of table.columns) {
            if (column.identifier == null) continue;    // e.g. count(*) without alias in a subquery
            symbolTable.storeSymbol({
                identifier: column.identifier.toLowerCase(),
                posOfDefinition: null,
                column: column,
                tableAlias: alias,
                referencedOnPositions: []
            });
        }
    }

    private resolveTermWithoutErrors(node: TermNode) {
        let errorCount = this.errorList.length;
        this.resolveTerm(node);
        this.errorList.length = errorCount;
    }

    resolveTerm(node: TermNode): SQLType {
        if (node == null) return null;

        switch (node.type) {

            case TokenType.keywordBetween:
                let firstOperand = this.resolveTerm(node.firstOperand);
                let secondOperand = this.resolveTerm(node.secondOperand);
                let thirdOperand = this.resolveTerm(node.thirdOperand);

                if(firstOperand == null || secondOperand == null || thirdOperand == null) return null;

                if(!firstOperand.canCastTo(SQLBaseType.getBaseType("double"))){
                    this.pushError("Hier wird eine Zahl erwartet.", "error", node.firstOperand.position);
                    return null;
                }                
                if(!secondOperand.canCastTo(SQLBaseType.getBaseType("double"))){
                    this.pushError("Hier wird eine Zahl erwartet.", "error", node.secondOperand.position);
                    return null;
                }                
                if(!thirdOperand.canCastTo(SQLBaseType.getBaseType("double"))){
                    this.pushError("Hier wird eine Zahl erwartet.", "error", node.thirdOperand.position);
                }        
                return SQLBaseType.getBaseType("boolean");        
                break;
            case TokenType.binaryOp:
                if ([TokenType.keywordIn, TokenType.keywordNotIn].indexOf(node.operator) >= 0) {
                    return this.resolveNotIn(node);
                }

                let typeLeft = this.resolveTerm(node.firstOperand);
                let typeRight = this.resolveTerm(node.secondOperand);
                if (typeLeft != null && typeRight != null) {
                    let resultType = typeLeft.getBinaryResultType(node.operator, typeRight);
                    if (resultType == null) {
                        this.pushError("Der Operator " + TokenTypeReadable[node.operator] + " ist für die Datentypen " + typeLeft.toString() + " und " + typeRight.toString() + " nicht definiert.", "error", node.position);
                    }
                    node.sqlType = resultType;
                    return resultType;
                } else {
                    return null;
                }
                break;
            case TokenType.unaryOp:
                let operandType = this.resolveTerm(node.operand);
                if (operandType != null) {
                    let resultType1 = operandType.getUnaryResultType(node.operator);
                    if (resultType1 == null) {
                        this.pushError("Der Operator " + TokenTypeReadable[node.operator] + " ist für einen Operanden des Datentyps " + operandType.toString() + " nicht definiert.", "error", node.position);
                    }
                    node.sqlType = resultType1;
                    return resultType1;
                } else {
                    return null;
                }
                break;
            case TokenType.callMethod:
                return this.resolveMethodCall(node);
                break;
            //    ConstantNode | IdentifierNode | DotNode | SelectNode | BracketsNode | StarAttributeNode | SelectNode | ListNode;

            case TokenType.constantNode:
                node.sqlType = SQLBaseType.fromConstantType(node.constantType);
                return node.sqlType;
                break;
            case TokenType.identifier:
                return this.resolveIdentifier(node);
                break;
            case TokenType.dot:
                return this.resolveDot(node);
                break;
            case TokenType.keywordSelect:
                let selectTable = this.resolveSubquery(node);
                if (selectTable.columns.length != 1) {
                    this.pushError("Die Ergebnistabelle einer Unterabfrage an dieser Stelle muss genau eine Spalte besitzen.", "error", node.position);
                    return null;
                }
                return selectTable.columns[0].type;
                break;
            case TokenType.rightBracket:   // BracketsNode
                node.sqlType = this.resolveTerm(node.termInsideBrackets);
                return node.sqlType;
                break;
            case TokenType.allColumns:
                this.pushError("Das Zeichen * kann hier nicht verwendet werden.", "error", node.position);
                break;
            case TokenType.list:
                this.pushError("Eine Liste wird hier nicht erwartet.", "error", node.position);
                break;
            default:
                break;
        }




    }

    resolveDot(node: DotNode): SQLType {
        let tableSymbols = this.getCurrentSymbolTable().findTables(node.identifierLeft.identifier);
        if (tableSymbols.length == 0 && this.getCurrentSymbolTable().isInsideSelectWithoutFrom()) {
            let column = this.tables.find(t => t.identifier.toLowerCase() == node.identifierLeft.identifier.toLowerCase())
                ?.columns.find(c => c.identifier.toLowerCase() == node.identifierRight.identifier.toLowerCase());
            if (column != null) {
                node.columnIdentifier = column.identifier;
                node.sqlType = column.type;
                return column.type;
            }
        }
        if (tableSymbols.length == 0) {
            this.pushError("Die Tabelle " + node.identifierLeft.identifier + " kann nicht gefunden werden.", "error", node.identifierLeft.position);
            return null;
        }
        if (tableSymbols.length > 1) {
            this.pushError("Der Tabellenbezeichner " + node.identifierLeft.identifier + " ist nicht eindeutig.", "error", node.identifierLeft.position);
            return null;
        }
        let table = tableSymbols[0].table;

        let columns = table.columns.filter(c => c.identifier?.toLowerCase() == node.identifierRight.identifier.toLowerCase());

        if (columns.length == 0) {
            this.pushError("Die Tabelle " + node.identifierLeft.identifier + " hat keine Spalte mit dem Bezeichner " + node.identifierRight.identifier + ".", "error", node.identifierRight.position);
            return;
        }

        if (columns.length > 1) {
            this.pushError("Die Tabelle " + node.identifierLeft.identifier + " hat mehrere Spalten mit dem Bezeichner " + node.identifierRight.identifier + ".", "error", node.identifierRight.position);
            return;
        }

        let column = columns[0];
        node.sqlType = column.type;
        node.columnIdentifier = column.identifier;
        return column.type;

    }

    resolveIdentifier(node: IdentifierNode): SQLType {
        let symbols = this.getCurrentSymbolTable().findColumn(node.identifier);
        if (symbols.length == 0 && this.getCurrentSymbolTable().isInsideSelectWithoutFrom()) {
            let columns = this.tables.flatMap(t => t.columns).filter(c => c.identifier.toLowerCase() == node.identifier.toLowerCase());
            if (columns.length > 0) {
                node.columnIdentifier = columns[0].identifier;
                // The type is unknown if columns of several tables have this identifier but different types.
                let hasUniqueType = columns.every(c => c.type?.toString() == columns[0].type?.toString());
                node.sqlType = hasUniqueType ? columns[0].type : null;
                return node.sqlType;
            }
        }
        if (symbols.length == 0) {
            this.pushError("Der Bezeichner " + node.identifier + " ist an dieser Stelle nicht bekannt.", "error", node.position);
            return null;
        }
        if (symbols.length > 1) {
            this.pushError("Der Bezeichner " + node.identifier + " ist nicht eindeutig.", "error", node.position);
            return null;
        }

        let symbol = symbols[0];
        node.columnIdentifier = symbol.column.identifier;
        node.sqlType = symbol.column.type;
        return symbol.column.type;
    }

    resolveMethodCall(node: MethodcallNode): SQLType {

        let methodStore = SQLMethodStore.getInstance();
        let methods = methodStore.getMethods(node.identifier);

        if (node.identifier.toLocaleLowerCase() == 'concat') {
            if(node.operands.length == 0){
                this.pushError("Die Methode concat benötigt mindestens einen Parameter.", "error", node.position);
                return null;
            }
            for (let operand of node.operands) this.resolveTermWithoutErrors(operand);     // operands may have any type
            let method = methods[0];
            node.sqlType = method.returnType;

            return node.sqlType;
        } else {
            let isCountMethod = node.identifier.toLocaleLowerCase() == "count";
            if(!isCountMethod){
                methods = methods.filter(m => m.parameters.length == node.operands.length);
            }
            if (node.operands.length == 1 && node.operands[0].type == TokenType.allColumns) {
                methods = methods.filter(m => m.acceptsStarParameter);
                if (methods.length > 0) {
                    node.sqlType = methods[0].returnType;
                    return node.sqlType;
                }
            }

            if (methods.length == 0) {
                this.pushError("Es gibt keine passende Methode mit dem Bezeichner '" + node.identifier + "'.", "error", node.position);
                return null;
            }

            let operandTypes = node.operands.map(operand => this.resolveTerm(operand));
            if (operandTypes.some(type => type == null)) {
                node.sqlType = methods[0].returnType;
                return node.sqlType;
            }

            // SQLite can't add time values, see TimeSumTranslator
            if (node.identifier.toLowerCase() == "sum" && operandTypes[0].getBaseTypeName() == "time") {
                this.timeSums.calls.push(node);
                node.sqlType = operandTypes[0];
                return node.sqlType;
            }

            for (let method of methods) {
                let found = true;
                for (let i = 0; i < method.parameters.length; i++) {
                    let methodParameter = method.parameters[i];
                    let operandType = operandTypes[i];
                    if(operandType == null) continue
                    if (!operandType.canCastTo(methodParameter.type)) {
                        found = false;
                        break;
                    }
                }
                if (found || isCountMethod) {
                    node.sqlType = method.returnType;
                    return node.sqlType;
                }
            }

            this.pushError("Es gibt keine passende Methode mit dem Bezeichner '" + node.identifier + "'.", "error", node.position);
            return null;
        }


    }

    resolveNotIn(node: BinaryOpNode): SQLType {

        if (node.firstOperand == null || node.secondOperand == null) return null;

        let operatorString = TokenTypeReadable[node.operator];

        this.resolveTerm(node.firstOperand);
        let leftType = node.firstOperand.sqlType;
        if (leftType != null) {
            if (node.secondOperand.type == TokenType.keywordSelect) {
                let selectNode = node.secondOperand;
                let resultColumns = this.resolveSubquery(selectNode).columns;
                // There are no columns if * refers to an unknown table. This error is already reported.
                if (resultColumns.length > 1) {
                    this.pushError("Wenn rechts vom Operator '" + operatorString + "' eine Unterabfrage steht, muss die Ergebnistabelle dieser Unterabfrage genau eine Spalte haben.", "error", selectNode.position);
                }
                let pType = resultColumns[0]?.type;     // null if the column is unknown
                if (pType != null && !pType.canCastTo(leftType)) {
                    this.pushError("Der Datentyp der Ergebnisspalte der Unterabfrage ist " + pType.toString() + ". Dieser kann nicht in den Datentyp " + leftType.toString() + " umgewandelt werden.", "error", selectNode.position);
                }
            } else if (node.secondOperand.type == TokenType.list) {
                let listNode = node.secondOperand;
                for (let element of listNode.elements) {
                    let elementType = SQLBaseType.fromConstantType(element.constantType);
                    element.sqlType = elementType;
                    if (!elementType.canCastTo(leftType)) {
                        this.pushError("Der Datentyp des Listenelements " + element.constant + " ist " + elementType.toString() + ". Er kann nicht in den Datentype " + leftType.toString() + " des Operanden auf der linken Seite des Operators '" + operatorString + "' umgewandelt werden.", "error", element.position);
                    }
                }
            } else {
                this.pushError("Der rechte Operand der Operatoren 'in' und 'not in' muss eine Unterabfrage oder eine Liste sein.", "error", node.secondOperand.position);
            }

        }

        return SQLBaseType.getBaseType("boolean");
    }

    resolveCreateView(astNode: CreateViewNode){
        let symbolTable = this.pushNewSymbolTable(astNode.position, astNode.endPosition);
        this.resolveSelect(astNode.selectStatement, []);
        symbolTable.childSymbolTables.push(this.symbolTableStack.pop());
    }


    resolveInsert(astNode: InsertNode) {

        let table: Table = null;
        let symbolTable = this.pushNewSymbolTable(astNode.position, astNode.select?.position ?? astNode.endPosition);
        if (astNode.table != null) {
            astNode.table.table = this.tables.find(t => t.identifier.toLowerCase() == astNode.table.identifier.toLocaleLowerCase());
            if (astNode.table.table == null) {
                this.pushError("Die Tabelle " + astNode.table.identifier + " gibt es nicht.", "error", astNode.table.position);
            } else {
                table = astNode.table.table;
                symbolTable.storeTableSymbols(table);
            }
        }

        let tableCompletionTo = astNode.endPosition;
        if (astNode.valuesPosition != null) tableCompletionTo = astNode.valuesPosition;
        if (astNode.columnsPosition != null) tableCompletionTo = astNode.columnsPosition;

        this.module.addCompletionHint(astNode.position, tableCompletionTo, false, true, ["into", "values"]);

        if (table != null) {
            this.module.addCompletionHint(tableCompletionTo, astNode.valuesPosition == null ? astNode.endPosition : astNode.valuesPosition, true, false, ["values"]);
        }

        // only for code completion
        new SymbolTable(symbolTable, astNode.position, tableCompletionTo).extractDatabaseStructure(this.databaseTool.databaseStructure);

        let columns: Column[] = [];
        // Parse column list
        if (astNode.columnList.length == 0) {
            if (table != null) {
                columns = table.columns;
            }
        } else {
            if (table != null) {
                for (let columnNode of astNode.columnList) {
                    let column = table.columns.find(c => c.identifier.toLowerCase() == columnNode.identifier.toLowerCase());
                    if (column == null) {
                        this.pushError("Die Tabelle " + table.identifier + " besitzt keine Spalte mit dem Bezeichner " + columnNode.identifier + ".", "error", columnNode.position);
                    } else {
                        columns.push(column);
                    }
                }
            }
        }

        let selectTable: Table = null;
        if (astNode.select != null) {
            // The select statement can't access the columns of the table into which the records are inserted.
            this.symbolTableStack.pop();
            selectTable = this.resolveSubquery(astNode.select);
            this.symbolTableStack.push(symbolTable);
        }

        if (columns.length > 0) {
            if (astNode.select != null) {
                let table = selectTable;
                if (table?.columns != null) {
                    if (columns.length != table.columns.length) {
                        this.pushError("Die insert-Anweisung erwartet " + columns.length + " Werte je Datensatz, die select-Anweisung liefert aber " + table.columns.length + ".", "error", astNode.position);
                    } else {
                        for (let i = 0; i < columns.length; i++) {
                            let insertColumn = columns[i];
                            let selectColumn = table.columns[i];
                            if (insertColumn.type != null && selectColumn.type != null) {
                                if (!selectColumn.type.canCastTo(insertColumn.type)) {
                                    this.pushError("Der Datentyp " + selectColumn.type.toString() + " der "
                                        + (i + 1) + "-ten Spalte des select-Terms kann nicht in den Datentyp " +
                                        insertColumn.type.toString() + " der entsprechenden Spalte der insert-Anweisung umgewandelt werden.", "error", astNode.position);
                                }
                            }
                        }
                    }
                }


            } else {
                // Parse value lists
                for (let valueList of astNode.values) {
                    if (valueList.length != columns.length && valueList.length > 0) {
                        this.pushError("Erwartet werden " + columns.length + " Elemente, hier stehen aber " + valueList.length + " Elemente in der Liste.", "error", valueList[0].position);
                    } else {
                        for (let i = 0; i < valueList.length; i++) {
                            let value = valueList[i];
                            let column = columns[i];
                            value.sqlType = SQLBaseType.fromConstantType(value.constantType);
                            // constantType == 40 means: null
                            // TODO: check if column is nullable!
                            let destType = column.type.toString().toLocaleLowerCase();
                            if (value.constantType == TokenType.keywordNull) {
                                if (!column.isNullable || column.notNull) {
                                    this.pushError("Die Spalte " + column.identifier + " ist nicht nullable, daher kann null hier nicht eingefügt werden.", "error", value.position);
                                }
                            } else if (!value.sqlType.canCastTo(column.type)) {
                                let error: string = "Der Wert " + value.constant + " vom Datentyp " + value.sqlType.toString() + " kann nicht in den Datentyp " + column.type.toString() + " der Spalte " + column.identifier + " umgewandelt werden.";

                                if (destType == "date") error += "<br><b>Tipp: </b>Datumswerte haben die Form 'yyyy-mm-dd', also z.B. '2022-06-15'.";
                                if (destType == "datetime" || destType == "timestamp") error += "<br><b>Tipp: </b>Timestamps haben die Form 'yyyy-mm-dd hh:min:ss', also z.B. '2022-06-15 07:56:22'.";

                                this.pushError(error, "error", value.position);
                            } else if (destType == "date") {
                                if (!isDate(value.constant)) {
                                    let error: string = `'${value.constant}' ist kein date-Wert.<br><b>Tipp: </b>Datumswerte haben die Form 'yyyy-mm-dd', also z.B. '2022-06-15'.`;
                                    this.pushError(error, "error", value.position);
                                }
                            } else if (destType == "datetime" || destType == "timestamp") {
                                if (!isDateTime(value.constant)) {
                                    let error: string = `'${value.constant}' ist kein ${destType}-Wert.<br><b>Tipp: </b>Timestamps haben die Form 'yyyy-mm-dd hh:min:ss', also z.B. '2022-06-15 07:56:22'.`;
                                    this.pushError(error, "error", value.position);
                                }
                            } else if (destType == "time") {
                                if (!isTime(value.constant)) {
                                    let error: string = `'${value.constant}' ist kein ${destType}-Wert.<br><b>Tipp: </b>Time-Werte haben die Form 'hh:min:ss', also z.B. '07:56:22'.`;
                                    this.pushError(error, "error", value.position);
                                }
                            }
                        }
                    }
                }

            }
        }

    }



}


