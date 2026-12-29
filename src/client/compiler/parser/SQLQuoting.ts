/**
 * The Lexer returns string constants and quoted identifiers without quotes and with resolved
 * escape sequences. Use these functions to insert them into SQL statements.
 */

export function quoteIdentifier(identifier: string): string {
    return '"' + identifier.replace(/"/g, '""') + '"';
}

export function stringToLiteral(text: string): string {
    // SQLite would regard the character with code 0 as end of the statement
    let parts = text.split("\0").map(part => "'" + part.replace(/'/g, "''") + "'");
    return parts.length == 1 ? parts[0] : "(" + parts.join(" || char(0) || ") + ")";
}

/**
 * Words which are reserved in SQLite, but not in standard SQL or not in the SQL-IDE. The german word "Alter" (= age) for example
 * is often used as column identifier.
 */
const reservedInSQLite = ["alter", "autoincrement", "cast", "check", "deferrable", "isnull", "nothing", "notnull", "raise", "returning",
    "transaction"];

export function isReservedInSQLite(identifier: string): boolean {
    return reservedInSQLite.includes(identifier.toLowerCase());
}
