import { Column } from "../../compiler/parser/SQLTable.js";
import { SQLDerivedType, SQLNumberEnumType, SQLTextEnumType, SQLType } from "../../compiler/parser/SQLTypes.js";
import { stringToLiteral } from "../../compiler/parser/SQLQuoting.js";
import { parseDate, parseDateTime, parseTime } from "../../../tools/StringTools.js";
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
        return column.type.values;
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
            let dateTime = parseDateTime(text);
            if (!dateTime) return { error: TableEditorMessages.DateTimeExpected() };
            return { value: dateTime, literal: stringToLiteral(dateTime) };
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
