import { Column } from "../../compiler/parser/SQLTable.js";
import { SQLDerivedType, SQLNumberEnumType, SQLTextEnumType, SQLType } from "../../compiler/parser/SQLTypes.js";
import { stringToLiteral } from "../../compiler/parser/SQLQuoting.js";
import { TableEditorMessages } from "./language/TableEditorMessages.js";

/**
 * Conversion between values of the database, the texts shown in the TableEditor and SQL literals.
 */

export type ColumnKind = "text" | "integer" | "float" | "boolean" | "enum" | "date" | "datetime" | "time";

export type ConversionResult = {
    error?: string,
    value?: any,        // value as SQLite will return it
    literal?: string
}

const integerTypes = ["int", "integer", "tinyint", "smallint", "mediumint", "bigint"];
const floatTypes = ["decimal", "numeric", "double", "real", "float"];

export function getColumnKind(column: Column): ColumnKind {
    let type = column.type;
    if (type instanceof SQLTextEnumType || type instanceof SQLNumberEnumType) {
        return getEnumValues(column).length > 0 ? "enum" : "text";
    }

    if (isBooleanType(type)) return "boolean";

    let baseType = type.getBaseTypeName().toLowerCase();
    if (integerTypes.indexOf(baseType) >= 0) return "integer";
    if (floatTypes.indexOf(baseType) >= 0) return "float";
    if (baseType == "date" || baseType == "time") return baseType;
    if (baseType == "datetime" || baseType == "timestamp") return "datetime";
    return "text";
}

function isBooleanType(type: SQLType): boolean {
    return ["boolean", "tinyint(1)"].indexOf(type?.toString()) >= 0;
}

function getEnumValues(column: Column): string[] {
    if (column.type instanceof SQLTextEnumType) {
        // values are SQL literals
        return column.type.values.map(v => v.replace(/^'(.*)'$/, "$1").replace(/''/g, "'"));
    }
    if (column.type instanceof SQLNumberEnumType) {
        return column.type.values.filter(v => !isNaN(v)).map(v => "" + v);
    }
    return [];
}

/**
 * Texts to choose from if only certain values are allowed, otherwise null
 */
export function getSelectableTexts(column: Column): string[] | null {
    switch (getColumnKind(column)) {
        case "boolean": return ["true", "false"];
        case "enum": return getEnumValues(column);
        default: return null;
    }
}

export function isBlob(value: any): boolean {
    return value instanceof Uint8Array;
}

/**
 * Text to edit. null is represented by an empty text.
 */
export function valueToText(value: any, type: SQLType): string {
    if (value == null) return "";
    if (isBlob(value)) return `BLOB (${value.length} Bytes)`;
    if (isBooleanType(type)) {
        if (value === 1) return "true";
        if (value === 0) return "false";
    }
    return "" + value;
}

export function valueToLiteral(value: any): string {
    if (value == null) return "null";
    if (isBlob(value)) {
        return "x'" + Array.from(<Uint8Array>value).map(b => b.toString(16).padStart(2, "0")).join("") + "'";
    }
    if (typeof value == "string") return stringToLiteral(value);
    return "" + value;
}

/**
 * Converts the text the user has entered. An empty text means null or, if the column is not nullable, an empty string.
 */
export function textToValue(text: string, column: Column): ConversionResult {
    let kind = getColumnKind(column);

    if (kind != "text" && kind != "enum") text = text.trim();

    if (text == "") {
        if (!column.notNull) return { value: null, literal: "null" };
        if (kind == "text") return { value: "", literal: "''" };
        return { error: TableEditorMessages.ValueRequired() };
    }

    switch (kind) {
        case "integer":
            if (!/^[+-]?\d+$/.test(text)) return { error: TableEditorMessages.IntegerExpected() };
            text = BigInt(text.replace("+", "")).toString();     // removes leading zeros
            return { value: Number(text), literal: text };

        case "float":
            if (!/^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(text)) return { error: TableEditorMessages.NumberExpected() };
            return { value: Number(text), literal: text.replace(/^\+/, "") };

        case "boolean": {
            let lowerCase = text.toLowerCase();
            if (["true", "1"].indexOf(lowerCase) >= 0) return { value: 1, literal: "1" };
            if (["false", "0"].indexOf(lowerCase) >= 0) return { value: 0, literal: "0" };
            return { error: TableEditorMessages.ValueNotAllowed("true, false") };
        }

        case "enum": {
            let enumValues = getEnumValues(column);
            if (enumValues.indexOf(text) < 0) return { error: TableEditorMessages.ValueNotAllowed(enumValues.join(", ")) };
            if (column.type instanceof SQLNumberEnumType) return { value: Number(text), literal: text };
            return { value: text, literal: stringToLiteral(text) };
        }

        case "date": {
            let date = parseDate(text);
            if (!date) return { error: TableEditorMessages.DateExpected() };
            return { value: date, literal: stringToLiteral(date) };
        }

        case "time": {
            let time = parseTime(text);
            if (!time) return { error: TableEditorMessages.TimeExpected() };
            return { value: time, literal: stringToLiteral(time) };
        }

        case "datetime": {
            let match = text.match(/^([^\sT]+)(?:(?:\s+|T)(\S+))?$/);
            let date = match ? parseDate(match[1]) : null;
            let time = match ? parseTime(match[2] ?? "00:00:00") : null;
            if (!date || !time) return { error: TableEditorMessages.DateTimeExpected() };
            return { value: date + " " + time, literal: stringToLiteral(date + " " + time) };
        }

        default: {
            let maxLength = getMaxLength(column);
            let length = Array.from(text).length;   // like SQLite's length function: count code points
            if (maxLength != null && length > maxLength) {
                return { error: TableEditorMessages.TextTooLong(maxLength, length) };
            }
            return { value: text, literal: stringToLiteral(text) };
        }
    }
}

function getMaxLength(column: Column): number | null {
    let type = column.type;
    if (type instanceof SQLDerivedType && ["varchar", "char"].indexOf(type.getBaseTypeName()) >= 0) {
        // see check function of varchar in SQLTypes.ts
        return Math.max(type.parameterValues[0], 1);
    }
    return null;
}

/**
 * Accepts YYYY-MM-DD, YYYY/MM/DD and the German notation DD.MM.YYYY.
 * @returns YYYY-MM-DD or null if text is not a valid date
 */
export function parseDate(text: string): string | null {
    let year: string, month: string, day: string;

    let match = text.match(/^(\d{4})([-\/])(\d{1,2})\2(\d{1,2})$/);
    if (match) {
        [, year, , month, day] = match;
    } else {
        match = text.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/);
        if (!match) return null;
        [, day, month, year] = match;
    }

    let y = Number(year), m = Number(month), d = Number(day);
    if (m < 1 || m > 12) return null;

    let isLeapYear = (y % 4 == 0 && y % 100 != 0) || y % 400 == 0;
    let daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    if (d < 1 || d > daysInMonth) return null;

    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/**
 * Accepts h:mm and h:mm:ss
 * @returns hh:mm:ss or null if text is not a valid time
 */
export function parseTime(text: string): string | null {
    let match = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!match) return null;
    if (Number(match[1]) > 23 || Number(match[2]) > 59 || Number(match[3] ?? 0) > 59) return null;
    return `${match[1].padStart(2, "0")}:${match[2]}:${match[3] ?? "00"}`;
}
