import { TextPosition } from "../lexer/Token.js";
import { ColumnNode, MethodcallNode } from "./AST.js";
import type { SQLStatement } from "./Parser.js";
import { quoteIdentifier } from "./SQLQuoting.js";

/** Calls of sum(...) with an operand of type time, collected by SymbolResolver */
export type TimeSums = {
    calls: MethodcallNode[],
    unnamedColumns: ColumnNode[]    // columns without alias which contain at least one of the calls
}

/**
 * SQLite stores time values as text, so sum('01:30:00') would be 1. This function replaces
 *      sum(a)    by    sec_to_time(sum(time_to_sec(a)))
 * for each operand of type time. Columns without alias get their original text as name, because SQLite would use the
 * replaced text as heading of the result table.
 */
export function translateTimeSums(statement: SQLStatement): string {
    let sql = statement.sql;
    let calls = (statement.timeSums?.calls ?? []).filter(call => call.rightBracketPosition != null);
    if (calls.length == 0) return sql;

    let lineOffsets: number[] = [0];
    for (let i = 0; i < sql.length; i++) {
        if (sql.charAt(i) == "\n") lineOffsets.push(i + 1);
    }

    let getOffset = (p: TextPosition) => {
        let line = p.line - statement.from.line;
        return lineOffsets[line] + p.column - (line == 0 ? statement.from.column : 1);
    }

    let insertions: { offset: number, text: string }[] = [];
    for (let call of calls) {
        insertions.push({ offset: getOffset(call.position), text: "sec_to_time(" });
        insertions.push({ offset: getOffset(call.parametersPosition), text: "time_to_sec(" });
        insertions.push({ offset: getOffset(call.rightBracketPosition), text: "))" });
    }
    for (let column of statement.timeSums.unnamedColumns) {
        let name = sql.substring(getOffset(column.termBegin), getOffset(column.termEnd)).trim();
        insertions.push({ offset: getOffset(column.nextTokenPosition), text: ` as ${quoteIdentifier(name)} ` });
    }
    insertions.sort((a, b) => a.offset - b.offset);

    let ret = "";
    let end = 0;
    for (let insertion of insertions) {
        ret += sql.substring(end, insertion.offset) + insertion.text;
        end = insertion.offset;
    }
    return ret + sql.substring(end);
}
