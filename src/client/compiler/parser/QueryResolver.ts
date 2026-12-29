import { parseDate, parseDateTime, parseTime } from "../../../tools/StringTools.js";
import type { SettingsStore } from "../../settings/SettingsStore.js";
import { DatabaseTool } from "../../sqljs-worker/DatabaseTools.js";
import { Error, ErrorLevel } from "../lexer/Lexer.js";
import { TextPosition, TokenType, TokenTypeReadable } from "../lexer/Token.js";
import { BinaryOpNode, CaseNode, CommonTableNode, ConstantNode, DotNode, IdentifierNode, JoinNode, ListNode, MethodcallNode, SelectNode, TableOrSubqueryNode, TermNode, WindowDefinitionNode } from "./AST.js";
import { EqualColumns, findEqualColumns, GroupByChecker, ResultColumn } from "./GroupByChecker.js";
import { Module } from "./Module.js";
import { findMethod, getMethodResult, getMethods } from "./SQLMethods.js";
import { sameName } from "./SQLiteTableDefinition.js";
import { stringToLiteral } from "./SQLQuoting.js";
import { Column, Table } from "./SQLTable.js";
import { getBinaryResult, getCommonType, getComparisonProblem, getConditionProblem, getUnaryResult, SQLBaseType, SQLDerivedType, SQLType } from "./SQLTypes.js";
import { StatementEdits } from "./StatementTranslator.js";
import { SymbolResolverMessages } from "./SymbolResolverMessages.js";
import { FromTable, SymbolTable } from "./SymbolTable.js";
import { findTerm, getColumnIdentifier, isAggregateCall, isColumn, isSameTerm, isWindowCall, removeBrackets } from "./TermTools.js";

/** Column of the tables in the from clause. Columns which are merged by natural join or using occur only once. */
type VisibleColumn = { column: Column, source: FromTable };

type FromClause = {
    tables: FromTable[],
    columns: VisibleColumn[],
    joins: JoinNode[],
    equalColumns: EqualColumns[]
}

type Clause = "where" | "on" | "group by" | "having" | "check";

/**
 * Returns the usual notation of a constant which is compared to a date or time or stored in such a column. SQLite compares texts, so
 * '2025-1-5' would be greater than '2025-02-01'. Returns null if the text isn't valid.
 */
export function normalizeDateOrTime(text: string, type: SQLType): string | null {
    if (text.includes(".")) return null;    // 31.12.2025 isn't valid in SQL
    switch (type.category) {
        case "date": return parseDate(text);
        case "time": return parseTime(text);
        case "datetime": return parseDateTime(text);
        default: return text;
    }
}

export function isDateOrTime(type: SQLType): boolean {
    return type != null && ["date", "time", "datetime"].includes(type.category);
}

export function getDateOrTimeHint(type: SQLType): string {
    switch (type.category) {
        case "date": return SymbolResolverMessages.DateHint();
        case "time": return SymbolResolverMessages.TimeHint();
        default: return SymbolResolverMessages.TimestampHint();
    }
}

/**
 * Resolves the tables and columns of select statements and terms and checks their types. All other statements are resolved by
 * SymbolResolver.
 *
 * Each term must be resolved exactly once because sums of time values and dates are translated here, too.
 */
export abstract class QueryResolver {

    protected symbolTableStack: SymbolTable[] = [];
    protected errorList: Error[];
    protected module: Module;

    /** all tables of the database */
    protected tables: Table[];
    /** Tables which are created by preceding statements but don't exist yet */
    protected pendingTables: Table[] = [];
    /** with ... as (...) */
    private commonTables: Table[] = [];

    protected edits: StatementEdits;     // of the current statement

    constructor(protected databaseTool: DatabaseTool, protected settings: SettingsStore) {
        this.tables = Table.fromTableStructureList(databaseTool.databaseStructure?.tables);
    }

    protected pushError(text: string, errorLevel: ErrorLevel, position: TextPosition) {
        this.errorList.push({ text: text, position: position, level: errorLevel });
    }

    protected findTable(name: string): Table | undefined {
        return this.commonTables.findLast(t => sameName(t.identifier, name)) ?? this.tables.find(t => sameName(t.identifier, name))
            ?? this.pendingTables.findLast(t => sameName(t.identifier, name));
    }

    // Symbol tables

    protected getCurrentSymbolTable(): SymbolTable {
        return this.symbolTableStack[this.symbolTableStack.length - 1];
    }

    protected pushNewSymbolTable(positionFrom: TextPosition, positionTo: TextPosition): SymbolTable {
        let symbolTable = new SymbolTable(this.getCurrentSymbolTable(), positionFrom, positionTo ?? { line: 100000, column: 1, length: 1 });
        this.symbolTableStack.push(symbolTable);
        return symbolTable;
    }

    /** Code completion offers all tables and their columns in the given range. */
    protected offerAllTables(parent: SymbolTable, from: TextPosition, to: TextPosition) {
        let symbolTable = new SymbolTable(parent, from, to);
        for (let table of [...this.tables, ...this.commonTables]) symbolTable.storeTableSymbols(table);
    }

    /** Executes the function without access to the symbols of the current symbol table. */
    protected withHiddenSymbols<T>(resolve: () => T): T {
        let symbolTable = this.getCurrentSymbolTable();
        let wasHidden = symbolTable.isHidden;
        symbolTable.isHidden = true;
        try {
            return resolve();
        } finally {
            symbolTable.isHidden = wasHidden;
        }
    }

    protected storeFromTable(source: FromTable, position: TextPosition) {
        if (source.name == null) return;    // subqueries may have no name
        this.getCurrentSymbolTable().storeSymbol({
            identifier: source.name, posOfDefinition: position, table: source.table, source: source,
            tableAlias: source.name == source.table.identifier ? undefined : source.name, referencedOnPositions: []
        });
    }

    protected storeColumns(columns: VisibleColumn[]) {
        for (let { column, source } of columns) {
            if (column.identifier == null) continue;    // e.g. count(*) without alias in a subquery
            this.getCurrentSymbolTable().storeSymbol({
                identifier: column.identifier, posOfDefinition: null, column: column, source: source,
                tableAlias: source.name == source.table.identifier ? undefined : source.name, referencedOnPositions: []
            });
        }
    }

    protected getColumns(source: FromTable): VisibleColumn[] {
        return source.table.columns.map(column => ({ column: column, source: source }));
    }

    // Select

    /** Resolves a whole select statement including union, order by, ... and returns its result table. */
    protected resolveSelect(selectNode: SelectNode, resultTypes: SQLType[] = [], onFirstResult?: (table: Table) => void): Table {
        let commonTableCount = this.commonTables.length;
        for (let commonTable of selectNode.commonTables ?? []) this.resolveCommonTable(commonTable);

        let resultTable: Table = null;
        let resultTables: Table[] = [];
        let stackSize = this.symbolTableStack.length;

        for (let node = selectNode, previous: SelectNode = null; node != null; previous = node, node = node.union) {
            this.symbolTableStack.length = stackSize;
            let table = this.resolveSimpleSelect(node, previous == null ? resultTypes : []);
            resultTables.push(table);

            if (previous == null) {
                resultTable = table;
                onFirstResult?.(table);
            } else if (table.columns.length != resultTable.columns.length && !table.isIncomplete && !resultTable.isIncomplete) {
                this.pushError(SymbolResolverMessages.UnionColumnCount(previous.setOperator), "error", previous.symbolTableEndPosition);
            }

            if (node.union == null) this.resolveOrderByAndLimit(node, selectNode, resultTables);
        }

        this.symbolTableStack.length = stackSize;
        this.commonTables.length = commonTableCount;
        return resultTable;
    }

    /** with <name> (<columns>) as (<query>) */
    private resolveCommonTable(node: CommonTableNode) {
        let stored: Table = null;

        // The query of a recursive table consists of two parts, the second one uses the result of the first.
        let store = (result: Table) => {
            stored = this.makeTable(node.name, result, node.columns.map(c => c.name));
            this.commonTables.push(stored);
        }

        let commonTableCount = this.commonTables.length;
        let result = this.resolveSelect(node.query, [], node.query.union == null ? undefined : store);
        this.commonTables.length = commonTableCount;
        if (stored == null) store(result); else this.commonTables.push(stored);

        if (node.columns.length > 0 && node.columns.length != result.columns.length && !result.isIncomplete) {
            this.pushError(SymbolResolverMessages.NamedColumnCount(node.name, node.columns.length, result.columns.length), "error", node.position);
        }
    }

    /** Copies the columns of a result table. */
    protected makeTable(name: string, result: Table, columnNames: string[] = []): Table {
        let table = new Table(name);
        table.isIncomplete = result.isIncomplete;
        table.columns = result.columns.map((c, i) => new Column(columnNames[i] ?? c.identifier, c.type, table, false, true, null, false));
        return table;
    }

    /** Without union, order by and limit. The symbol table remains on the stack. */
    private resolveSimpleSelect(selectNode: SelectNode, resultTypes: SQLType[]): Table {
        let resultTable: Table = new Table(null);

        let symbolTable = this.pushNewSymbolTable(selectNode.position, selectNode.symbolTableEndPosition);
        selectNode.symbolTable = symbolTable;

        if (selectNode.values != null) {
            this.resolveValues(selectNode.values, resultTable);
            resultTypes.push(...resultTable.columns.map(c => c.type));
            return resultTable;
        }

        // from
        let from: FromClause = { tables: [], columns: [], joins: [], equalColumns: [] };
        from.columns = this.resolveTableOrSubquery(selectNode.fromNode, from);
        this.storeColumns(from.columns);

        if (selectNode.fromStartPosition != null) {
            this.offerAllTables(symbolTable, selectNode.fromStartPosition, selectNode.fromEndPosition);
        }
        if (selectNode.fromNode == null) {
            symbolTable.fromIsMissing = true;
            // Code completion offers the columns of all tables. (They aren't stored in selectNode.symbolTable because
            // identifiers which occur in several tables would be ambiguous.)
            this.offerAllTables(symbolTable, selectNode.position, selectNode.fromStartPosition ?? selectNode.symbolTableEndPosition);
        }

        for (let join of from.joins) {
            if (join.on == null) continue;
            this.resolveCondition(join.on, "on");
            if (join.kind == "inner") from.equalColumns.push(...findEqualColumns(join.on));
        }

        // Column list. Aliases are stored afterwards because they aren't visible inside of the column list.
        let resultColumns = this.resolveColumnList(selectNode, from);
        for (let { term, column } of resultColumns) {
            let type = column?.type ?? term.sqlType;
            resultTable.columns.push(new Column(column?.identifier ?? this.getColumnName(term), type, resultTable, false, true, null, false));
            resultTypes.push(type);
        }
        // Table.columns must have one entry for each result column, so the aliases are set here
        resultColumns.forEach(({ node }, i) => {
            if (node.alias != null) resultTable.columns[i].identifier = node.alias;
        });
        resultTable.isIncomplete = from.tables.some(t => t.table.isIncomplete) && selectNode.columnList.some(c => c.type == TokenType.allColumns);

        resultColumns.forEach(({ node }, i) => {
            if (node.alias == null) return;
            symbolTable.storeSymbol({
                identifier: node.alias, posOfDefinition: node.term.position, referencedOnPositions: [],
                column: resultTable.columns[i], isColumnAlias: true, aliasTerm: node.term
            });
        });

        if (selectNode.whereNode != null) {
            this.resolveCondition(selectNode.whereNode, "where");
            from.equalColumns.push(...findEqualColumns(selectNode.whereNode));
        }

        for (let term of selectNode.groupByNode?.columnList ?? []) {
            if (this.isColumnNumber(term, resultColumns.length, resultTable)) continue;
            this.resolveTerm(term);
            this.checkAggregates(term, "group by");
        }

        for (let window of selectNode.windows ?? []) this.resolveWindow(window);

        if (selectNode.havingNode != null) {
            this.resolveCondition(selectNode.havingNode, "having");
            if (!GroupByChecker.isGrouped(selectNode)) {
                this.pushError(SymbolResolverMessages.HavingWithoutGroupBy(), "error", selectNode.havingNode.position);
            }
        }

        this.checkColumnsAgainstGroupBy(selectNode, resultColumns, from);

        return resultTable;
    }

    /** Returns the columns of the result table. * is replaced by the columns of the tables. */
    private resolveColumnList(selectNode: SelectNode, from: FromClause): (ResultColumn & { column?: Column })[] {
        let resultColumns: (ResultColumn & { column?: Column })[] = [];

        for (let node of selectNode.columnList) {
            if (node.type != TokenType.allColumns) {
                this.resolveTerm(node.term);
                resultColumns.push({ node: node, term: node.term });
                continue;
            }

            let columns = from.columns;
            if (node.table != null) {
                let sources = from.tables.filter(t => sameName(t.name, node.table.identifier));
                if (sources.length != 1) {
                    this.pushError(sources.length == 0 ? SymbolResolverMessages.TableNotFound(node.table.identifier)
                        : SymbolResolverMessages.TableIdentifierAmbiguous(node.table.identifier), "error", node.position);
                    continue;
                }
                columns = this.getColumns(sources[0]);
            } else if (selectNode.fromNode == null) {
                this.pushError(SymbolResolverMessages.StarWithoutFrom(), "error", node.position);
            }

            for (let { column, source } of columns) {
                let term: IdentifierNode = {
                    type: TokenType.identifier, identifier: column.identifier ?? "", position: node.position, source: source, sqlType: column.type
                };
                resultColumns.push({ node: node, term: term, column: column });
            }
        }

        return resultColumns;
    }

    /** Name of a result column without alias: name of the selected column or undefined if the term is more complex */
    private getColumnName(term: TermNode): string | undefined {
        term = removeBrackets(term);
        return isColumn(term) ? getColumnIdentifier(term) : undefined;
    }

    private resolveValues(rows: TermNode[][], resultTable: Table) {
        for (let row of rows) {
            row.forEach(value => this.resolveTerm(value));
            if (row.length != rows[0].length) {
                this.pushError(SymbolResolverMessages.InsertValueCount(rows[0].length, row.length), "error", row[0].position);
            }
        }
        rows[0]?.forEach((_, i) => {
            let type = getCommonType(rows.map(row => row[i]?.sqlType ?? null)).type;
            resultTable.columns.push(new Column("column" + (i + 1), type, resultTable, false, true, null, false));
        });
    }

    private resolveOrderByAndLimit(node: SelectNode, firstNode: SelectNode, resultTables: Table[]) {
        let isCompound = node != firstNode;
        let columnCount = resultTables[0].columns.length;

        for (let orderBy of node.orderByNode ?? []) {
            let term = orderBy.column;
            if (this.isColumnNumber(term, columnCount, resultTables[0])) continue;

            if (!isCompound) {
                this.resolveTerm(term);
                continue;
            }

            // After union only columns of the result are known.
            let inner = removeBrackets(term);
            let isResultColumn = inner.type == TokenType.identifier
                && resultTables.some(table => table.isIncomplete || table.columns.some(c => sameName(c.identifier, inner.identifier)));
            for (let select = firstNode; select != null && !isResultColumn; select = select.union) {
                isResultColumn = select.columnList.some(c => c.term != null && isSameTerm(c.term, term));
            }
            if (!isResultColumn) {
                this.pushError(SymbolResolverMessages.OrderByNeedsResultColumn(), "error", term.position);
            }
        }

        this.withHiddenSymbols(() => {
            for (let term of [node.limitNode?.numberOfRows, node.limitNode?.offset]) {
                let type = this.resolveTerm(term);
                if (type != null && !["integer", "unknown"].includes(type.category)) {
                    this.pushError(SymbolResolverMessages.NumberExpected(), "error", term.position);
                }
            }
        });
    }

    /** order by 2, group by 2 */
    private isColumnNumber(term: TermNode, columnCount: number, resultTable: Table): boolean {
        let inner = removeBrackets(term);
        if (inner?.type != TokenType.constantNode || inner.constantType != TokenType.integerConstant) return false;
        inner.sqlType = SQLBaseType.fromConstantType(inner.constantType);
        if ((inner.constant < 1 || inner.constant > columnCount) && !resultTable.isIncomplete) {
            this.pushError(SymbolResolverMessages.ColumnNumberUnknown(inner.constant, columnCount), "error", inner.position);
        }
        return true;
    }

    private checkColumnsAgainstGroupBy(selectNode: SelectNode, resultColumns: ResultColumn[], from: FromClause) {
        let setting = this.settings.getValue("compiler.errors.correctGroupByAttributes");
        if (setting == "none") return;
        let level: ErrorLevel = setting == "warning" ? "warning" : "error";

        let checker = new GroupByChecker(selectNode, resultColumns, from.tables, from.equalColumns);
        for (let column of checker.findUngroupedColumns()) {
            this.pushError(selectNode.groupByNode == null ? SymbolResolverMessages.ColumnsMustBeInGroupBy()
                : SymbolResolverMessages.ColumnNotInGroupBy(getColumnIdentifier(column)), level, column.position);
        }
    }

    // from

    /** Stores the tables into the symbol table and returns their columns. */
    private resolveTableOrSubquery(node: TableOrSubqueryNode, from: FromClause): VisibleColumn[] {
        switch (node?.type) {
            case TokenType.table: {
                let table = this.findTable(node.identifier);
                if (table == null) {
                    this.pushError(SymbolResolverMessages.NotATable(node.identifier), "error", node.position);
                    table = new Table(node.identifier);
                    table.isIncomplete = true;
                }
                node.table = table;
                return this.addFromTable({ name: node.alias ?? table.identifier, table: table }, node.position, from);
            }

            case TokenType.subquery: {
                // The query can't access the other tables of the from clause.
                let result = this.withHiddenSymbols(() => this.resolveSelect(node.query));
                node.table = this.makeTable(node.alias ?? undefined, result);
                return this.addFromTable({ name: node.alias ?? undefined, table: node.table }, node.position, from);
            }

            case TokenType.keywordJoin: {
                let left = this.resolveTableOrSubquery(node.firstOperand, from);
                let right = this.resolveTableOrSubquery(node.secondOperand, from);
                from.joins.push(node);
                return this.mergeColumns(node, left, right, from);
            }

            default:
                return [];
        }
    }

    private addFromTable(source: FromTable, position: TextPosition, from: FromClause): VisibleColumn[] {
        from.tables.push(source);
        this.storeFromTable(source, position);
        return this.getColumns(source);
    }

    /** natural join, join ... using (...) */
    private mergeColumns(node: JoinNode, left: VisibleColumn[], right: VisibleColumn[], from: FromClause): VisibleColumn[] {
        let find = (columns: VisibleColumn[], name: string) => columns.find(c => name != null && sameName(c.column.identifier, name));
        let isIncomplete = (columns: VisibleColumn[], operand: TableOrSubqueryNode) =>
            from.tables.some(t => t.table.isIncomplete && (operand?.type == TokenType.keywordJoin || operand?.table == t.table));

        let names: string[] = [];
        if (node.isNatural) {
            names = left.map(c => c.column.identifier).filter(name => find(right, name) != null);
        } else {
            for (let { name, position } of node.using ?? []) {
                if (find(left, name) != null && find(right, name) != null) {
                    names.push(name);
                } else if (!isIncomplete(left, node.firstOperand) && !isIncomplete(right, node.secondOperand)) {
                    this.pushError(SymbolResolverMessages.UsingColumnUnknown(name), "error", position);
                }
            }
        }

        if (node.kind == "inner") {
            for (let name of names) {
                let [first, second] = [left, right].map(columns => {
                    let { column, source } = find(columns, name);
                    let identifier: IdentifierNode = { type: TokenType.identifier, identifier: column.identifier, position: node.position, source: source };
                    return identifier;
                });
                from.equalColumns.push([first, second]);
            }
        }

        return left.concat(right.filter(c => !names.some(name => sameName(name, c.column.identifier))));
    }

    // Terms

    /** where, on, having, check */
    protected resolveCondition(term: TermNode, clause: Clause) {
        if (term == null) return;
        let type = this.resolveTerm(term);
        let problem = type == null ? undefined : getConditionProblem(type);
        if (problem != null) this.pushError(SymbolResolverMessages.ConditionNotBoolean(clause, type.toString()), problem, term.position);
        this.checkAggregates(term, clause);
    }

    /** Aggregate functions are only possible in the column list, having and order by. */
    protected checkAggregates(term: TermNode, clause: Clause) {
        let check = (t: TermNode): boolean => {
            if (t.type == TokenType.identifier && t.aliasTerm != null) return findTerm(t.aliasTerm, check) != null;
            return isWindowCall(t) || clause != "having" && isAggregateCall(t);
        };
        let found = findTerm(term, check);
        if (found == null) return;

        let call = found.type == TokenType.identifier ? <MethodcallNode>findTerm(found.aliasTerm, check) : <MethodcallNode>found;
        this.pushError(SymbolResolverMessages.AggregateNotAllowed(call.identifier ?? "", clause), "error", found.position);
    }

    /** Returns null if the type can't be determined because of an error. */
    protected resolveTerm(node: TermNode): SQLType | null {
        if (node == null) return null;
        let type = this.getTypeOfTerm(node) ?? null;
        node.sqlType = type;
        return type;
    }

    private getTypeOfTerm(node: TermNode): SQLType | null {
        const boolean = SQLBaseType.getBaseType("boolean");

        switch (node.type) {

            case TokenType.constantNode:
                return this.resolveConstant(node);

            case TokenType.identifier:
                return this.resolveIdentifier(node);

            case TokenType.dot:
                return this.resolveDot(node);

            case TokenType.rightBracket:
                return this.resolveTerm(node.termInsideBrackets);

            case TokenType.callMethod:
                return this.resolveMethodCall(node);

            case TokenType.keywordBetween:
                this.resolveTerm(node.firstOperand);
                for (let operand of [node.secondOperand, node.thirdOperand]) {
                    this.resolveTerm(operand);
                    this.checkComparison("between", node.firstOperand, operand, operand.position);
                }
                return boolean;

            case TokenType.binaryOp:
                return this.resolveBinaryOperator(node);

            case TokenType.unaryOp: {
                let operandType = this.resolveTerm(node.operand);
                if (operandType == null) {
                    return node.operator == TokenType.plus || node.operator == TokenType.minus ? null : boolean;
                }
                let result = getUnaryResult(node.operator, operandType);
                if (result.problem != null) {
                    this.pushError(SymbolResolverMessages.UnaryOperatorNotDefined(TokenTypeReadable[node.operator], operandType.toString()), result.problem, node.position);
                }
                return result.type;
            }

            case TokenType.keywordIs: {
                let type = this.resolveTerm(node.operand);
                if (node.kind == "distinct") {
                    this.resolveTerm(node.secondOperand);
                    if (!this.isNull(node.operand) && !this.isNull(node.secondOperand)) {
                        this.checkComparison("is distinct from", node.operand, node.secondOperand, node.position);
                    }
                } else if (type != null && getConditionProblem(type) != null) {
                    this.pushError(SymbolResolverMessages.UnaryOperatorNotDefined("is true/false", type.toString()), getConditionProblem(type), node.position);
                }
                return boolean;
            }

            case TokenType.keywordCase:
                return this.resolveCase(node);

            case TokenType.cast: {
                this.resolveTerm(node.operand);
                let baseType = node.datatype?.baseType ?? SQLBaseType.getBaseType("integer");
                return node.datatype?.parameters?.length > 0 ? new SQLDerivedType(baseType, node.datatype.parameters) : baseType;
            }

            case TokenType.keywordExists:
                this.resolveSelect(node.query);
                return boolean;

            case TokenType.keywordSelect: {
                let table = this.resolveSelect(node);
                if (table.columns.length != 1) {
                    if (!table.isIncomplete) this.pushError(SymbolResolverMessages.SubqueryNeedsOneColumn(), "error", node.position);
                    return null;
                }
                return table.columns[0].type;
            }

            case TokenType.allColumns:
                this.pushError(SymbolResolverMessages.StarNotAllowed(), "error", node.position);
                return null;

            case TokenType.list:
                node.elements.forEach(element => this.resolveTerm(element));
                this.pushError(SymbolResolverMessages.ListNotExpected(), "error", node.position);
                return null;
        }

        return null;
    }

    private resolveConstant(node: ConstantNode): SQLType {
        if (node.datatype == null) return SQLBaseType.fromConstantType(node.constantType);
        let type = SQLBaseType.getBaseType(node.datatype);
        this.normalizeConstant(node, type, "error");
        return type;
    }

    /** Translates a constant like '2025-1-5' if it's used as value of the given type. */
    protected normalizeConstant(term: TermNode, type: SQLType, levelIfInvalid: ErrorLevel): boolean {
        let constant = removeBrackets(term);
        if (constant?.type != TokenType.constantNode || constant.constantType != TokenType.stringConstant || !isDateOrTime(type)) return true;

        let text = "" + constant.constant;
        let normalized = normalizeDateOrTime(text, type);
        if (normalized == null) {
            this.pushError(SymbolResolverMessages.WrongValueFormat(text, type.toString()) + getDateOrTimeHint(type), levelIfInvalid, constant.position);
            return false;
        }
        if (normalized != text) this.edits?.replace(constant.position, constant.position, stringToLiteral(normalized));
        return true;
    }

    protected isNull(term: TermNode): boolean {
        let constant = removeBrackets(term);
        return constant?.type == TokenType.constantNode && constant.constantType == TokenType.keywordNull;
    }

    /** Both operands have to be resolved already. */
    private checkComparison(operator: string, left: TermNode, right: TermNode, position: TextPosition) {
        if (left?.sqlType == null || right?.sqlType == null) return;

        if (this.isNull(left) || this.isNull(right)) {
            this.pushError(SymbolResolverMessages.ComparisonWithNull(operator == "<>" ? "is not null" : "is null"), "warning", position);
            return;
        }

        this.normalizeConstant(left, right.sqlType, "warning");
        this.normalizeConstant(right, left.sqlType, "warning");

        let problem = getComparisonProblem(left.sqlType, right.sqlType);
        if (problem != null) {
            this.pushError(SymbolResolverMessages.BinaryOperatorNotDefined(operator, left.sqlType.toString(), right.sqlType.toString()), problem, position);
        }
    }

    private resolveBinaryOperator(node: BinaryOpNode): SQLType | null {
        const boolean = SQLBaseType.getBaseType("boolean");
        const comparisonOperators = [TokenType.equal, TokenType.notEqual, TokenType.lower, TokenType.lowerOrEqual, TokenType.greater, TokenType.greaterOrEqual];
        let operator = TokenTypeReadable[node.operator];

        if (node.operator == TokenType.keywordIn || node.operator == TokenType.keywordNotIn) {
            this.resolveIn(node);
            return boolean;
        }

        let { firstOperand: left, secondOperand: right } = node;
        if (comparisonOperators.includes(node.operator)) {
            if (left.type == TokenType.list || right.type == TokenType.list) {
                this.resolveRowComparison(operator, left, right, node.position);
            } else {
                this.resolveTerm(left);
                this.resolveTerm(right);
                this.checkComparison(operator, left, right, node.position);
            }
            return boolean;
        }

        let leftType = this.resolveTerm(left);
        let rightType = this.resolveTerm(right);
        this.resolveTerm(node.escape);
        if (leftType == null || rightType == null) {
            return [TokenType.keywordAnd, TokenType.keywordOr, TokenType.keywordLike, TokenType.keywordNotLike].includes(node.operator) ? boolean : null;
        }

        let result = getBinaryResult(node.operator, leftType, rightType);
        if (result.problem != null) {
            this.pushError(SymbolResolverMessages.BinaryOperatorNotDefined(operator, leftType.toString(), rightType.toString()), result.problem, node.position);
        }
        return result.type;
    }

    /** Resolves a row (a, b) or a subquery and returns the types of its columns. Returns null if they are unknown. */
    private resolveRow(node: TermNode): SQLType[] | null {
        if (node.type == TokenType.list) return node.elements.map(element => this.resolveTerm(element));
        if (node.type == TokenType.keywordSelect) {
            let table = this.resolveSelect(node);
            return table.isIncomplete ? null : table.columns.map(c => c.type);
        }
        return [this.resolveTerm(node)];
    }

    /** (a, b) = (1, 2) */
    private resolveRowComparison(operator: string, left: TermNode, right: TermNode, position: TextPosition) {
        let leftTypes = this.resolveRow(left);
        let rightTypes = this.resolveRow(right);
        if (leftTypes == null || rightTypes == null) return;

        if (leftTypes.length != rightTypes.length) {
            this.pushError(SymbolResolverMessages.RowLengthsDiffer(leftTypes.length, rightTypes.length), "error", position);
        } else if (left.type == TokenType.list && right.type == TokenType.list) {
            let rightElements = right.elements;
            left.elements.forEach((element, i) => this.checkComparison(operator, element, rightElements[i], rightElements[i].position));
        } else {
            this.checkColumnTypes(leftTypes, rightTypes, right.position);
        }
    }

    private checkColumnTypes(leftTypes: SQLType[], rightTypes: SQLType[], position: TextPosition) {
        leftTypes.forEach((leftType, i) => {
            let rightType = rightTypes[i];
            let problem = leftType == null || rightType == null ? undefined : getComparisonProblem(leftType, rightType);
            if (problem != null) this.pushError(SymbolResolverMessages.SubqueryTypeMismatch(rightType.toString(), leftType.toString()), problem, position);
        });
    }

    private resolveIn(node: BinaryOpNode) {
        let operator = TokenTypeReadable[node.operator];
        let { firstOperand: left, secondOperand: right } = node;
        let leftTypes = this.resolveRow(left);

        if (right.type == TokenType.keywordSelect) {
            let rightTypes = this.resolveRow(right);
            if (leftTypes == null || rightTypes == null) return;
            if (rightTypes.length != leftTypes.length) {
                this.pushError(leftTypes.length == 1 ? SymbolResolverMessages.SubqueryAfterOperatorNeedsOneColumn(operator)
                    : SymbolResolverMessages.RowLengthsDiffer(leftTypes.length, rightTypes.length), "error", right.position);
            } else {
                this.checkColumnTypes(leftTypes, rightTypes, right.position);
            }
            return;
        }

        for (let element of (<ListNode>right).elements) {
            if (left.type == TokenType.list) {
                this.resolveElementOfRowList(operator, left, element);
                continue;
            }

            let type = this.resolveTerm(element);
            if (type == null || left.sqlType == null) continue;
            if (this.isNull(element)) {
                if (node.operator == TokenType.keywordNotIn) this.pushError(SymbolResolverMessages.NotInWithNull(), "warning", element.position);
                continue;
            }
            this.normalizeConstant(element, left.sqlType, "warning");
            let problem = getComparisonProblem(left.sqlType, type);
            if (problem != null) {
                let constant = removeBrackets(element);
                let text = constant.type == TokenType.constantNode ? constant.constant : isColumn(constant) ? getColumnIdentifier(constant) : "";
                this.pushError(SymbolResolverMessages.ListElementTypeMismatch(text, type.toString(), left.sqlType.toString(), operator), problem, element.position);
            }
        }
    }

    /** (a, b) in ((1, 2), (3, 4)) */
    private resolveElementOfRowList(operator: string, left: ListNode, element: TermNode) {
        let types = this.resolveRow(element);
        if (types == null) return;
        if (element.type != TokenType.list || types.length != left.elements.length) {
            this.pushError(SymbolResolverMessages.RowLengthsDiffer(left.elements.length, types.length), "error", element.position);
            return;
        }
        let elements = element.elements;
        left.elements.forEach((leftElement, i) => this.checkComparison(operator, leftElement, elements[i], elements[i].position));
    }

    private resolveCase(node: CaseNode): SQLType | null {
        this.resolveTerm(node.operand);
        for (let { when } of node.branches) {
            let type = this.resolveTerm(when);
            if (type == null) continue;
            if (node.operand != null) {
                this.checkComparison("=", node.operand, when, when.position);
            } else if (getConditionProblem(type) != null) {
                this.pushError(SymbolResolverMessages.ConditionNotBoolean("when", type.toString()), getConditionProblem(type), when.position);
            }
        }

        let results = [...node.branches.map(b => b.then), node.elseTerm].filter(term => term != null);
        let common = getCommonType(results.map(term => this.resolveTerm(term)));
        if (common.mismatch != null) {
            this.pushError(SymbolResolverMessages.CaseTypesDiffer(common.mismatch[0].toString(), common.mismatch[1].toString()), "warning", node.position);
        }
        return common.type;
    }

    // Columns

    private resolveDot(node: DotNode): SQLType | null {
        let tableName = node.identifierLeft.identifier;
        let columnName = node.identifierRight.identifier;
        if (columnName == "") return null;      // the parser has already reported an error

        let symbolTable = this.getCurrentSymbolTable();
        let symbols = symbolTable.findTables(tableName);

        if (symbols.length == 0 && symbolTable.isInsideSelectWithoutFrom()) {
            let column = this.findTable(tableName)?.columns.find(c => sameName(c.identifier, columnName));
            if (column != null) {
                node.columnIdentifier = column.identifier;
                return column.type;
            }
        }
        if (symbols.length != 1) {
            this.pushError(symbols.length == 0 ? SymbolResolverMessages.TableNotFound(tableName) : SymbolResolverMessages.TableIdentifierAmbiguous(tableName),
                "error", node.identifierLeft.position);
            return null;
        }

        let table = symbols[0].table;
        let columns = table.columns.filter(c => c.identifier != null && sameName(c.identifier, columnName));
        if (columns.length != 1) {
            if (columns.length > 1 || !table.isIncomplete) {
                this.pushError(columns.length == 0 ? SymbolResolverMessages.TableHasNoColumn(tableName, columnName)
                    : SymbolResolverMessages.TableHasSeveralColumns(tableName, columnName), "error", node.identifierRight.position);
            }
            return null;
        }

        node.source = symbols[0].source;
        node.columnIdentifier = columns[0].identifier;
        return columns[0].type;
    }

    private resolveIdentifier(node: IdentifierNode): SQLType | null {
        let symbolTable = this.getCurrentSymbolTable();
        let symbols = symbolTable.findColumn(node.identifier);

        if (symbols.length == 0) {
            if (symbolTable.isInsideSelectWithoutFrom()) {
                let columns = this.tables.concat(this.pendingTables).flatMap(t => t.columns).filter(c => sameName(c.identifier, node.identifier));
                if (columns.length > 0) {
                    node.columnIdentifier = columns[0].identifier;
                    // The type is unknown if columns of several tables have this identifier but different types.
                    let hasUniqueType = columns.every(c => c.type?.toString() == columns[0].type?.toString());
                    return hasUniqueType ? columns[0].type : null;
                }
            }
            if (!symbolTable.containsIncompleteTable()) {
                let message = SymbolResolverMessages.IdentifierUnknown(node.identifier);
                if (node.isDoubleQuoted) message += SymbolResolverMessages.SingleQuotesHint(node.identifier);
                this.pushError(message, "error", node.position);
            }
            return null;
        }

        if (symbols.length > 1 && !symbols[0].isColumnAlias) {
            this.pushError(SymbolResolverMessages.IdentifierAmbiguous(node.identifier), "error", node.position);
            return null;
        }

        node.columnIdentifier = symbols[0].column.identifier;
        node.source = symbols[0].source;
        node.aliasTerm = symbols[0].aliasTerm;
        return symbols[0].column.type;
    }

    // Methods

    private resolveMethodCall(node: MethodcallNode): SQLType | null {
        let isCountStar = node.identifier.toLowerCase() == "count" && node.operands.length == 1 && node.operands[0].type == TokenType.allColumns
            && !node.distinctBeforeParameters;

        for (let orderBy of node.orderBy ?? []) this.resolveTerm(orderBy.column);
        if (node.filter != null) this.resolveCondition(node.filter, "where");
        if (node.over != null) this.resolveWindow(node.over);

        let methods = getMethods(node.identifier);
        let method = findMethod(node.identifier, node.operands.length);

        if (methods.length == 0) {
            for (let operand of node.operands) if (operand.type != TokenType.allColumns) this.resolveTerm(operand);
            this.pushError(SymbolResolverMessages.MethodUnknown(node.identifier), "error", node.position);
            return null;
        }

        if (!isCountStar && node.operands.some(o => o.type == TokenType.allColumns)) {
            this.pushError(SymbolResolverMessages.NoMatchingMethod(node.identifier, ["*"], methods.map(m => m.signature)), "error", node.position);
            return null;
        }

        let operandTypes = isCountStar ? [SQLBaseType.getBaseType("integer")] : node.operands.map(operand => this.resolveTerm(operand));

        if (method == null) {
            this.pushError(SymbolResolverMessages.WrongParameterCount(node.identifier, node.operands.length, methods.map(m => m.signature)), "error", node.position);
            return null;
        }

        this.checkKindOfMethod(node, method.kind);

        // SQLite can't add time values because it stores them as text.
        if (["sum", "avg"].includes(method.identifier) && operandTypes[0]?.category == "time") {
            this.edits?.insertBefore(node.position, "sec_to_time(");
            this.edits?.insertBefore(node.parametersPosition, "time_to_sec(");
            this.edits?.insertBefore(node.rightBracketPosition, ")");
            this.edits?.insertBefore(node.nextTokenPosition, ")");
            return SQLBaseType.getBaseType("time");
        }

        let result = getMethodResult(method, operandTypes);
        if (result.problem != null) {
            this.pushError(SymbolResolverMessages.NoMatchingMethod(node.identifier, operandTypes.map(t => t?.toString() ?? "?"), methods.map(m => m.signature)),
                result.problem, node.position);
        }
        return result.type;
    }

    private checkKindOfMethod(node: MethodcallNode, kind: "scalar" | "aggregate" | "window") {
        if (kind == "window" && node.over == null) {
            this.pushError(SymbolResolverMessages.OverMissing(node.identifier), "error", node.position);
        }
        if (kind != "aggregate") {
            let keyword = node.distinctBeforeParameters ? "distinct" : node.filter != null ? "filter" : node.orderBy != null ? "order by"
                : kind == "scalar" && node.over != null ? "over" : null;
            if (keyword != null) this.pushError(SymbolResolverMessages.OnlyForAggregates(node.identifier, keyword), "error", node.position);
        } else if (node.over == null) {
            let inner = node.operands.map(o => findTerm(o, isAggregateCall)).find(o => o != null);
            if (inner != null) this.pushError(SymbolResolverMessages.NestedAggregates(node.identifier), "error", inner.position);
        }
    }

    private resolveWindow(window: WindowDefinitionNode) {
        for (let term of [...window.partitionBy, ...window.orderBy.map(o => o.column)]) this.resolveTerm(term);
    }

}
