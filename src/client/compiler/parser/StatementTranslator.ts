import { TextPosition, Token, TokenList, TokenType } from "../lexer/Token.js";
import { ColumnNode } from "./AST.js";
import type { SQLStatement } from "./Parser.js";
import { isReservedInSQLite, quoteIdentifier } from "./SQLQuoting.js";

/** The text is a function if it depends on the time of execution. */
type EditText = string | (() => string);

type SQLEdit = {
    from: number,   // indices in the source text, from == to: insertion
    to: number,
    text: EditText,
    order: number
}

/** Order of insertions at the same position, see StatementEdits.insertBefore */
export enum InsertionOrder { default, columnAlias, afterQuery }

/**
 * Statements are passed to SQLite with the text the user has written. Parser and SymbolResolver collect here the parts which have
 * to be changed because SQLite doesn't understand them (or in another way). All positions have to be positions of tokens.
 */
export class StatementEdits {

    private edits: SQLEdit[] = [];

    /**
     * Columns without alias. If they are changed, then they get their original text as name. Otherwise SQLite would use the
     * changed text as heading of the result table.
     */
    unnamedColumns: ColumnNode[] = [];

    constructor(private tokenList: TokenList) {

    }

    insertBefore(position: TextPosition, text: EditText, order: InsertionOrder = InsertionOrder.default) {
        this.edits.push({ from: position.offset, to: position.offset, text: text, order: order });
    }

    /** Replaces all tokens from first to last. */
    replace(first: TextPosition, last: TextPosition, text: EditText) {
        this.edits.push({ from: first.offset, to: last.endOffset, text: text, order: 0 });
    }

    /**
     * @param to end of the last token
     */
    render(from: number, to: number): { sql: string, isTranslated: boolean, hasQuotedIdentifiers: boolean } {
        let index = this.findTokenIndex(from);
        let endIndex = index;
        while (endIndex < this.tokenList.length && this.tokenList[endIndex].position.offset < to) endIndex++;

        // Insertions after the last token are stored at the position of the next one.
        let nextIndex = endIndex;
        while (nextIndex < this.tokenList.length && isSpaceOrComment(this.tokenList[nextIndex])) nextIndex++;
        let limit = this.tokenList[nextIndex]?.position.offset ?? Number.MAX_SAFE_INTEGER;

        let edits = this.edits.filter(e => e.from >= from && (e.from < to || e.from == e.to && e.from <= limit));
        let tokensWithEscapes = this.tokenList.slice(index, endIndex).filter(t => t.sqliteText != null && !isSpaceOrComment(t));
        let isTranslated = edits.length > 0 || tokensWithEscapes.length > 0;
        if (isTranslated) edits.push(...this.getColumnNames(edits, tokensWithEscapes, from, limit));

        edits.sort((a, b) => a.from - b.from || (a.to == a.from ? 0 : 1) - (b.to == b.from ? 0 : 1) || a.order - b.order);

        let sql = "";
        let hasQuotedIdentifiers = false;
        let editIndex = 0;
        while (index < endIndex) {
            let token = this.tokenList[index];
            let replacedUpTo: number = null;

            while (editIndex < edits.length && edits[editIndex].from <= token.position.offset) {
                let edit = edits[editIndex++];
                sql += getText(edit);
                if (edit.to > edit.from) replacedUpTo = edit.to;
            }

            if (replacedUpTo != null) {
                while (index < endIndex && this.tokenList[index].position.offset < replacedUpTo) index++;
                while (editIndex < edits.length && edits[editIndex].from < replacedUpTo) editIndex++;
                continue;
            }

            if (this.isReservedIdentifier(index)) {
                sql += "`" + token.raw + "`";
                hasQuotedIdentifiers = true;
            } else {
                sql += token.sqliteText ?? token.raw;
                if (token.sqliteText != null) isTranslated = true;
            }
            index++;
        }

        for (; editIndex < edits.length; editIndex++) sql += getText(edits[editIndex]);

        return { sql: sql, isTranslated: isTranslated, hasQuotedIdentifiers: hasQuotedIdentifiers };
    }

    private getColumnNames(edits: SQLEdit[], tokensWithEscapes: Token[], from: number, limit: number): SQLEdit[] {
        let columnNames: SQLEdit[] = [];
        for (let column of this.unnamedColumns) {
            let begin = column.termBegin.offset;
            let end = column.nextTokenPosition.offset;
            if (begin < from || end > limit) continue;

            let isChanged = edits.some(e => e.from >= begin && (e.from < end || e.from == e.to && e.from == end && e.order == 0))
                || tokensWithEscapes.some(t => t.position.offset >= begin && t.position.offset < end);
            if (!isChanged) continue;

            let name = "";
            for (let i = this.findTokenIndex(begin); this.tokenList[i]?.position.offset < column.termEnd.offset; i++) name += this.tokenList[i].raw;
            columnNames.push({ from: end, to: end, text: ` as ${quoteIdentifier(name.trim())} `, order: InsertionOrder.columnAlias });
        }
        return columnNames;
    }

    private isReservedIdentifier(index: number): boolean {
        let token = this.tokenList[index];
        if (token.tt != TokenType.identifier || token.isQuotedIdentifier || !isReservedInSQLite(token.raw)) return false;
        if (token.raw.toLowerCase() != "cast") return true;
        do index++; while (index < this.tokenList.length && isSpaceOrComment(this.tokenList[index]));
        return this.tokenList[index]?.tt != TokenType.leftBracket;
    }

    /** Index of the first token which begins at or after the given offset */
    private findTokenIndex(offset: number): number {
        let min = 0;
        let max = this.tokenList.length;
        while (min < max) {
            let middle = (min + max) >> 1;
            if (this.tokenList[middle].position.offset < offset) min = middle + 1; else max = middle;
        }
        return min;
    }

}

function isSpaceOrComment(token: Token): boolean {
    return [TokenType.space, TokenType.tab, TokenType.newline, TokenType.comment].includes(token.tt);
}

function getText(edit: SQLEdit): string {
    return typeof edit.text == "string" ? edit.text : edit.text();
}

/**
 * Returns the statement as SQLite understands it.
 * isTranslated is false if the text differs at most by the quotes around identifiers which are reserved in SQLite.
 */
export function translateStatement(statement: SQLStatement): { sql: string, isTranslated: boolean } {
    if (statement.edits == null) return { sql: statement.sql, isTranslated: false };     // generated by the IDE

    let rendered = statement.edits.render(statement.from.offset, statement.endOffset);
    if (!rendered.isTranslated && !rendered.hasQuotedIdentifiers) return { sql: statement.sql, isTranslated: false };

    let semicolon = /;\s*$/.test(statement.sql ?? "") ? ";" : "";
    return { sql: rendered.sql + semicolon, isTranslated: rendered.isTranslated };
}

/** Text of a select statement without semicolon */
export function translateQuery(statement: SQLStatement): string {
    return statement.edits.render(statement.from.offset, statement.endOffset).sql;
}
