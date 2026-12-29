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
