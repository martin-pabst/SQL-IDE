import { Lexer } from "../lexer/Lexer.js";
import { TokenType } from "../lexer/Token.js";

/**
 * The Lexer returns string constants and quoted identifiers without quotes and with resolved
 * escape sequences. Use these functions to insert them into SQL statements.
 */

export function quoteIdentifier(identifier: string): string {
    return '"' + identifier.replace(/"/g, '""') + '"';
}

export function stringToLiteral(text: string): string {
    return "'" + text.replace(/'/g, "''") + "'";
}


/**
 * SQLite reserves the word "alter", but the german word "Alter" (= age) is often used as column identifier. This function
 * encloses it in backticks if it is used as identifier in a statement which is passed to SQLite as it is.
 * (If the column doesn't exist then SQLite would interpret "alter" with double quotes as string constant.)
 */
export function quoteReservedIdentifiers(sql: string): string {
    if (sql == null || !/alter/i.test(sql)) return sql;

    let lineOffsets: number[] = [0];
    for (let i = 0; i < sql.length; i++) {
        if (sql.charAt(i) == "\n") lineOffsets.push(i + 1);
    }

    let ret = "";
    let end = 0;
    for (let token of new Lexer().lex(sql).tokens) {
        if (token.tt != TokenType.identifier || token.isQuotedIdentifier || ("" + token.value).toLowerCase() != "alter") continue;
        let offset = lineOffsets[token.position.line - 1] + token.position.column - 1;
        let word = sql.substring(offset, offset + 5);
        if (word.toLowerCase() != "alter") continue;
        ret += sql.substring(end, offset) + "`" + word + "`";
        end = offset + 5;
    }
    return ret + sql.substring(end);
}
