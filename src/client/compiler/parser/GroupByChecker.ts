import { TokenType } from "../lexer/Token.js";
import { ColumnNode, DotNode, IdentifierNode, SelectNode, TermNode } from "./AST.js";
import { FromTable } from "./SymbolTable.js";
import { findTerm, getColumnIdentifier, getOperands, isAggregateCall, isColumn, isSameTerm, removeBrackets } from "./TermTools.js";

export type ResultColumn = { node: ColumnNode, term: TermNode };

type ColumnReference = { source: FromTable, name: string };

/** The columns have the same value in each record, e.g. because of "on a.id = b.a_id". */
export type EqualColumns = [IdentifierNode | DotNode, IdentifierNode | DotNode];

/** a.x = b.y and ... */
export function findEqualColumns(condition: TermNode): EqualColumns[] {
    condition = removeBrackets(condition);
    if (condition?.type != TokenType.binaryOp) return [];
    if (condition.operator == TokenType.keywordAnd) {
        return findEqualColumns(condition.firstOperand).concat(findEqualColumns(condition.secondOperand));
    }
    let first = removeBrackets(condition.firstOperand);
    let second = removeBrackets(condition.secondOperand);
    return condition.operator == TokenType.equal && isColumn(first) && isColumn(second) ? [[first, second]] : [];
}

/**
 * If a select statement has a group by clause or aggregate functions, then outside of aggregate functions its
 * columns may only refer to
 * - columns or terms which are part of the group by clause
 * - columns which depend on them: if the primary key of a table is part of the group by clause, then all other columns of this
 *   table are unique within each group.
 *
 * All terms have to be resolved before.
 */
export class GroupByChecker {

    private groupByTerms: TermNode[] = [];
    private groupedColumns: ColumnReference[] = [];

    /**
     * @param resultColumns columns of the result table, * is replaced by the columns of the tables
     */
    constructor(private selectNode: SelectNode, private resultColumns: ResultColumn[], private fromTables: FromTable[],
        private equalColumns: EqualColumns[]) {

        for (let term of selectNode.groupByNode?.columnList ?? []) this.addGroupByTerm(term);
        this.addDependentColumns();
    }

    /** Aggregate functions which are only part of the having clause don't suffice in SQLite. */
    static isGrouped(selectNode: SelectNode): boolean {
        return selectNode.groupByNode != null || selectNode.columnList.some(c => findTerm(c.term, isAggregateCall) != null);
    }

    /** At most one column for each term of the column list, so * doesn't cause many errors. */
    findUngroupedColumns(): (IdentifierNode | DotNode)[] {
        if (!GroupByChecker.isGrouped(this.selectNode)) return [];

        let columns: Map<ColumnNode, IdentifierNode | DotNode> = new Map();
        for (let { node, term } of this.resultColumns) {
            if (columns.has(node)) continue;
            let column = this.findUngroupedColumn(term);
            if (column != null) columns.set(node, column);
        }
        return Array.from(columns.values());
    }

    private addGroupByTerm(term: TermNode) {
        this.groupByTerms.push(term);
        let inner = removeBrackets(term);

        if (inner?.type == TokenType.identifier && inner.aliasTerm != null) {   // group by <alias>
            this.groupByTerms.push(inner.aliasTerm);
            inner = removeBrackets(inner.aliasTerm);
        } else if (inner?.type == TokenType.constantNode && inner.constantType == TokenType.integerConstant) {    // group by <number of column>
            let column = this.resultColumns[Number(inner.constant) - 1];
            if (column == null) return;
            this.groupByTerms.push(column.term);
            inner = removeBrackets(column.term);
        }

        if (isColumn(inner)) this.addColumn(inner.source, getColumnIdentifier(inner));
    }

    private addColumn(source: FromTable | undefined, name: string): boolean {
        if (source == null || this.isGroupedColumn(source, name)) return false;
        this.groupedColumns.push({ source: source, name: name.toLowerCase() });
        return true;
    }

    private isGroupedColumn(source: FromTable, name: string): boolean {
        return this.groupedColumns.some(c => c.source == source && c.name == name.toLowerCase());
    }

    private addDependentColumns() {
        let hasChanged: boolean;
        do {
            hasChanged = false;

            for (let source of this.fromTables) {
                let primaryKey = source.table.primaryKey;
                if (primaryKey.length == 0 || !primaryKey.every(name => this.isGroupedColumn(source, name))) continue;
                for (let column of source.table.columns) {
                    if (column.identifier != null && this.addColumn(source, column.identifier)) hasChanged = true;
                }
            }

            for (let columns of this.equalColumns) {
                for (let [from, to] of [columns, [columns[1], columns[0]]]) {
                    if (from.source != null && this.isGroupedColumn(from.source, getColumnIdentifier(from))
                        && this.addColumn(to.source, getColumnIdentifier(to))) hasChanged = true;
                }
            }
        } while (hasChanged);
    }

    /** Returns the first column inside of term which is neither grouped nor parameter of an aggregate function. */
    private findUngroupedColumn(term: TermNode): IdentifierNode | DotNode | null {
        if (term == null || isAggregateCall(term) || this.groupByTerms.some(groupByTerm => isSameTerm(term, groupByTerm))) return null;

        if (isColumn(term)) {
            // Unknown columns are reported elsewhere, columns of an outer select statement are constant here.
            if (!this.fromTables.includes(term.source) || this.isGroupedColumn(term.source, getColumnIdentifier(term))) return null;
            return term;
        }

        for (let operand of getOperands(term)) {
            let column = this.findUngroupedColumn(operand);
            if (column != null) return column;
        }
        return null;
    }

}
