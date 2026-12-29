import type { TableStructure } from "../../sqljs-worker/DatabaseTools.js";
import { quoteIdentifier } from "./SQLQuoting.js";

/**
 * Splits the text of a create table or create index statement stored in sqlite_master into its parts, so that single
 * parts can be changed while all others are preserved literally. This is not done with Lexer and Parser because they
 * only know a subset of SQLite's syntax (e.g. no check constraints), so parts of imported databases would get lost.
 */

type SQLiteToken = {
    kind: "word" | "quotedIdentifier" | "string" | "other",
    text: string,   // lower case if kind == "word", without quotes if kind == "quotedIdentifier"
    from: number,
    to: number
}

export type ConstraintKind = "primary" | "unique" | "check" | "foreign" | "index";

/** Part of a column definition, e.g. "not null" or "constraint c check(a > 0)" */
export type ColumnAttribute = {
    kind: "primary" | "notNull" | "null" | "unique" | "check" | "default" | "collate" | "references" | "generated",
    name?: string,
    text: string
}

export type ColumnClause = {
    name: string,
    type: string,
    attributes: ColumnAttribute[],
    text: string    // null if the column has been changed
}

export type TableConstraint = {
    kind: "primary" | "unique" | "check" | "foreign",
    name?: string,
    columns: string[],          // empty for check constraints
    text: string                // without "constraint <name>"
}

export type IndexDefinition = {
    name: string,
    unique: boolean,
    sql: string,
    columns: { name: string | null, text: string }[],   // name == null: expression
    rest: string                                        // where-clause of partial index
}

/** Constraint or index that can be addressed by its name in alter table statements */
export type NamedConstraint = {
    kind: ConstraintKind,
    name: string,
    hasExplicitName: boolean,
    columns: string[],
    column?: ColumnClause,          // if the constraint is part of a column definition
    attribute?: ColumnAttribute,
    tableConstraint?: TableConstraint
}

function tokenize(sql: string): SQLiteToken[] {
    let regEx = /\s+|--[^\n]*|\/\*[^]*?(?:\*\/|$)|("(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]*\])|('(?:[^']|'')*')|([\p{L}\p{N}_$]+(?:\.\d+)?)|([^])/uy;
    let tokens: SQLiteToken[] = [];
    let match: RegExpExecArray;
    while ((match = regEx.exec(sql)) != null) {
        let position = { from: match.index, to: match.index + match[0].length };
        if (match[1] != null) {
            tokens.push({ kind: "quotedIdentifier", text: unquoteIdentifier(match[1]), ...position });
        } else if (match[2] != null) {
            tokens.push({ kind: "string", text: match[2], ...position });
        } else if (match[3] != null) {
            tokens.push({ kind: "word", text: match[3].toLowerCase(), ...position });
        } else if (match[4] != null) {
            tokens.push({ kind: "other", text: match[4], ...position });
        }
    }
    return tokens;
}

function unquoteIdentifier(identifier: string): string {
    let quote = identifier.charAt(0);
    let inner = identifier.substring(1, identifier.length - 1);
    return quote == "[" ? inner : inner.split(quote + quote).join(quote);
}

export function sameName(a: string, b: string): boolean {
    return a != null && b != null && a.toLowerCase() == b.toLowerCase();
}

export function containsName(names: string[], name: string): boolean {
    return names.some(n => sameName(n, name));
}

/** Returns the index of the bracket that closes the one at tokens[index] */
function findClosingBracket(tokens: SQLiteToken[], index: number): number {
    let depth = 0;
    for (let i = index; i < tokens.length; i++) {
        if (tokens[i].kind != "other") continue;
        if (tokens[i].text == "(") depth++;
        if (tokens[i].text == ")" && --depth == 0) return i;
    }
    return -1;
}

function splitAtCommas(tokens: SQLiteToken[]): SQLiteToken[][] {
    let parts: SQLiteToken[][] = [[]];
    let depth = 0;
    for (let token of tokens) {
        if (token.kind == "other") {
            if (token.text == "(") depth++;
            if (token.text == ")") depth--;
            if (token.text == "," && depth == 0) {
                parts.push([]);
                continue;
            }
        }
        parts[parts.length - 1].push(token);
    }
    return parts.filter(part => part.length > 0);
}

function getText(sql: string, tokens: SQLiteToken[]): string {
    return tokens.length == 0 ? "" : sql.substring(tokens[0].from, tokens[tokens.length - 1].to);
}

function isWord(token: SQLiteToken, ...words: string[]): boolean {
    return token != null && token.kind == "word" && words.indexOf(token.text) >= 0;
}

/** Column names inside of the first brackets of tokens */
function getColumnList(tokens: SQLiteToken[]): string[] {
    let open = tokens.findIndex(t => t.kind == "other" && t.text == "(");
    if (open < 0) return [];
    return splitAtCommas(tokens.slice(open + 1, findClosingBracket(tokens, open))).map(part => nameOf(part[0], ""));
}

/** Identifiers are only stored in lower case if they aren't quoted, so take the name from the original text */
function nameOf(token: SQLiteToken, sql: string): string {
    return token.kind == "word" && sql != "" ? sql.substring(token.from, token.to) : token.text;
}

export class SQLiteTableDefinition {

    columns: ColumnClause[] = [];
    constraints: TableConstraint[] = [];

    /** e.g. without rowid */
    tableOptions: string = "";

    private constructor(public name: string) {

    }

    /**
     * Returns null if the statement can't be parsed (e.g. create virtual table ...).
     */
    static parse(tableName: string, sql: string): SQLiteTableDefinition | null {
        let tokens = tokenize(sql ?? "");

        let open = tokens.findIndex(t => t.kind == "other" && t.text == "(");
        let close = open < 0 ? -1 : findClosingBracket(tokens, open);
        if (!isWord(tokens[0], "create") || close < 0 || tokens.slice(0, open).some(t => isWord(t, "virtual"))) return null;

        let definition = new SQLiteTableDefinition(tableName);
        definition.tableOptions = getText(sql, tokens.slice(close + 1).filter(t => t.text != ";"));

        for (let part of splitAtCommas(tokens.slice(open + 1, close))) {
            if (isWord(part[0], "constraint", "primary", "unique", "check", "foreign")) {
                definition.constraints.push(SQLiteTableDefinition.parseTableConstraint(sql, part));
            } else {
                definition.columns.push(SQLiteTableDefinition.parseColumnTokens(sql, part));
            }
        }

        return definition;
    }

    /** Parses a single column definition, e.g. "id" int not null */
    static parseColumn(sql: string): ColumnClause {
        return SQLiteTableDefinition.parseColumnTokens(sql, tokenize(sql));
    }

    private static parseTableConstraint(sql: string, tokens: SQLiteToken[]): TableConstraint {
        let name: string = undefined;
        if (isWord(tokens[0], "constraint")) {
            name = nameOf(tokens[1], sql);
            tokens = tokens.slice(2);
        }
        let kind = <TableConstraint["kind"]>tokens[0].text;
        return {
            kind: kind,
            name: name,
            columns: kind == "check" ? [] : getColumnList(tokens),
            text: getText(sql, tokens)
        };
    }

    private static parseColumnTokens(sql: string, tokens: SQLiteToken[]): ColumnClause {
        const beginAttributeWords = {
            "primary": "primary", "not": "notNull", "null": "null", "unique": "unique", "check": "check", "default": "default",
            "collate": "collate", "references": "references", "generated": "generated", "as": "generated"
        };

        let typeTokens: SQLiteToken[] = [];
        let attributes: { kind: ColumnAttribute["kind"], name?: string, tokens: SQLiteToken[] }[] = [];
        let current: SQLiteToken[] = typeTokens;
        let depth = 0;

        for (let i = 1; i < tokens.length; i++) {
            let token = tokens[i];
            let previous = tokens[i - 1];

            if (token.kind == "other" && token.text == "(") depth++;
            if (token.kind == "other" && token.text == ")") depth--;

            if (depth == 0 && isWord(token, "constraint")) {
                // the attribute itself follows after the name
                let attribute = { kind: undefined, name: nameOf(tokens[i + 1], sql), tokens: [] };
                attributes.push(attribute);
                current = attribute.tokens;
                i++;
                continue;
            }

            let belongsToPrevious = isWord(token, "null") && isWord(previous, "not", "set", "default")
                || isWord(token, "default") && isWord(previous, "set")
                || isWord(token, "not") && isWord(tokens[i + 1], "deferrable")
                || isWord(token, "as") && isWord(previous, "always");

            if (depth == 0 && token.kind == "word" && beginAttributeWords[token.text] != null && !belongsToPrevious) {
                let last = attributes[attributes.length - 1];
                if (last != null && last.kind == null) {
                    last.kind = beginAttributeWords[token.text];
                } else {
                    last = { kind: beginAttributeWords[token.text], tokens: [] };
                    attributes.push(last);
                    current = last.tokens;
                }
            }

            current.push(token);
        }

        return {
            name: nameOf(tokens[0], sql),
            type: getText(sql, typeTokens),
            attributes: attributes.filter(a => a.kind != null).map(a => ({ kind: a.kind, name: a.name, text: getText(sql, a.tokens) })),
            text: getText(sql, tokens)
        };
    }

    getColumn(name: string): ColumnClause | undefined {
        return this.columns.find(c => sameName(c.name, name));
    }

    /** Call this method after changing a column, otherwise the original text is used. */
    static markAsChanged(column: ColumnClause) {
        column.text = null;
    }

    static hasAttribute(column: ColumnClause, kind: ColumnAttribute["kind"]): boolean {
        return column.attributes.some(a => a.kind == kind);
    }

    static isAutoincrement(column: ColumnClause): boolean {
        return column.attributes.some(a => a.kind == "primary" && /\bautoincrement\b/i.test(a.text));
    }

    getPrimaryKeyColumns(): string[] {
        let column = this.columns.find(c => SQLiteTableDefinition.hasAttribute(c, "primary"));
        if (column != null) return [column.name];
        return this.constraints.find(c => c.kind == "primary")?.columns.map(c => this.getColumn(c)?.name ?? c) ?? [];
    }

    isWithoutRowId(): boolean {
        return /\bwithout\s+rowid\b/i.test(this.tableOptions);
    }

    /**
     * Lists all constraints including those without explicit name. As in MySQL a foreign key without name is called
     * <table>_ibfk_<number>. Unnamed unique constraints are called <table>_<columns>, the primary key PRIMARY.
     */
    getNamedConstraints(): NamedConstraint[] {
        let list: NamedConstraint[] = [];

        for (let column of this.columns) {
            for (let attribute of column.attributes) {
                let kind: ConstraintKind = attribute.kind == "references" ? "foreign" : <any>attribute.kind;
                if (["primary", "unique", "check", "foreign"].indexOf(kind) < 0) continue;
                list.push({
                    kind: kind, name: attribute.name, hasExplicitName: attribute.name != null, columns: [column.name],
                    column: column, attribute: attribute
                });
            }
        }

        for (let constraint of this.constraints) {
            list.push({
                kind: constraint.kind, name: constraint.name, hasExplicitName: constraint.name != null,
                columns: constraint.columns.map(c => this.getColumn(c)?.name ?? c), tableConstraint: constraint
            })
        }

        let explicitNames = list.filter(c => c.hasExplicitName).map(c => c.name);
        let foreignKeyNumber = 0;
        for (let constraint of list) {
            if (constraint.hasExplicitName) continue;
            switch (constraint.kind) {
                case "foreign":
                    do {
                        constraint.name = this.name + "_ibfk_" + (++foreignKeyNumber);
                    } while (containsName(explicitNames, constraint.name));
                    break;
                case "unique":
                    constraint.name = this.name + "_" + constraint.columns.join("_");
                    break;
                case "primary":
                    constraint.name = "PRIMARY";
                    break;
                case "check":
                    constraint.name = "CHECK";
                    break;
            }
        }

        return list;
    }

    getNextForeignKeyName(): string {
        let names = this.getNamedConstraints().map(c => c.name);
        let number = names.filter(name => /_ibfk_\d+$/.test(name)).length;
        let name: string;
        do {
            name = this.name + "_ibfk_" + (++number);
        } while (containsName(names, name));
        return name;
    }

    /**
     * Foreign keys without name are addressed by their position (see getNamedConstraints). Store the name, so that it
     * stays the same when other foreign keys are dropped.
     */
    storeForeignKeyNames() {
        for (let constraint of this.getNamedConstraints()) {
            if (constraint.kind != "foreign" || constraint.hasExplicitName) continue;
            if (constraint.attribute != null) {
                constraint.attribute.name = constraint.name;
                SQLiteTableDefinition.markAsChanged(constraint.column);
            } else {
                constraint.tableConstraint.name = constraint.name;
            }
        }
    }

    removeConstraint(constraint: NamedConstraint) {
        if (constraint.attribute != null) {
            constraint.column.attributes = constraint.column.attributes.filter(a => a != constraint.attribute);
            SQLiteTableDefinition.markAsChanged(constraint.column);
        } else {
            this.constraints = this.constraints.filter(c => c != constraint.tableConstraint);
        }
    }

    static columnToSQL(column: ColumnClause): string {
        if (column.text != null) return column.text;
        let parts = [quoteIdentifier(column.name)];
        if (column.type != "") parts.push(column.type);
        for (let attribute of column.attributes) {
            parts.push(constraintPraefix(attribute.name) + attribute.text);
        }
        return parts.join(" ");
    }

    /** DatabaseTool.parseDatabaseStructure expects one column per line (enum values) */
    toSQL(tableName: string): string {
        let lines = this.columns.map(c => SQLiteTableDefinition.columnToSQL(c))
            .concat(this.constraints.map(c => constraintPraefix(c.name) + c.text));
        return `create table ${quoteIdentifier(tableName)}(\n   ${lines.join(",\n   ")}\n)${this.tableOptions == "" ? "" : " " + this.tableOptions};`;
    }

}

function constraintPraefix(name: string | undefined): string {
    return name == null ? "" : `constraint ${quoteIdentifier(name)} `;
}

/** Is the given name used as identifier in this SQL fragment? */
export function sqlContainsIdentifier(sql: string, name: string): boolean {
    return tokenize(sql).some(t => (t.kind == "word" || t.kind == "quotedIdentifier") && sameName(t.text, name));
}

export function parseIndex(name: string, sql: string): IndexDefinition {
    let tokens = tokenize(sql);
    let open = tokens.findIndex(t => t.kind == "other" && t.text == "(");
    let close = findClosingBracket(tokens, open);

    return {
        name: name,
        unique: isWord(tokens[1], "unique"),
        sql: sql,
        columns: splitAtCommas(tokens.slice(open + 1, close)).map(part => {
            let isColumn = part[0].kind != "string" && part.slice(1).every((t, i) => isWord(t, "asc", "desc", "collate") || isWord(part[i], "collate"));
            return { name: isColumn ? nameOf(part[0], sql) : null, text: getText(sql, part) };
        }),
        rest: getText(sql, tokens.slice(close + 1).filter(t => t.text != ";"))
    };
}

export function indexToSQL(index: IndexDefinition, tableName: string): string {
    return `create ${index.unique ? "unique " : ""}index ${quoteIdentifier(index.name)} on ${quoteIdentifier(tableName)}(`
        + index.columns.map(c => c.text).join(", ") + ")" + (index.rest == "" ? "" : " " + index.rest) + ";";
}

/** Everything that can be dropped by its name with alter table */
export function getNamedConstraintsAndIndexes(tableStructure: TableStructure): NamedConstraint[] {
    let definition = SQLiteTableDefinition.parse(tableStructure.name, tableStructure.completeSQL);
    let list = definition == null ? [] : definition.getNamedConstraints().filter(c => c.kind != "check" || c.hasExplicitName);

    for (let index of tableStructure.indexes ?? []) {
        list.push({
            kind: index.unique ? "unique" : "index", name: index.name, hasExplicitName: true,
            columns: index.columns.map(c => c.name ?? c.text)
        });
    }
    return list;
}

/**
 * The SQL-IDE enforces data types with check constraints (see checkFunction in SQLTypes.ts), e.g. check(round("a") = "a").
 * They have to be replaced if the type of the column changes. Checks written by the user stay.
 */
export function isTypeCheck(column: ColumnClause, attribute: ColumnAttribute): boolean {
    if (attribute.kind != "check" || attribute.name != null) return false;

    let normalize = (s: string) => s.toLowerCase().replace(/[\s"`\[\]]/g, "");
    let name = normalize(column.name);
    let check = normalize(attribute.text);
    check = check.substring("check(".length, check.length - 1);

    return check == `round(${name})=${name}`
        || check == `${name}==0or${name}==1`
        || ["istime", "isdate", "isdatetime"].some(f => check == `${f}(${name})`)
        || check.startsWith(`length(${name})<=`) && /^\d+$/.test(check.substring(`length(${name})<=`.length))
        || /enum/i.test(column.type) && check.startsWith(`${name}in(`);
}
