import type { ErrorLevel } from "../lexer/Lexer.js";
import { TokenType } from "../lexer/Token.js";
import { stringToLiteral } from "./SQLQuoting.js";

type CheckFunction = (columnIdentifier: string, parameterValues: any[]) => string;

/** The type check only distinguishes between these categories, e.g. all character types can be compared with each other. */
export type TypeCategory = "text" | "integer" | "float" | "boolean" | "date" | "time" | "datetime" | "blob" | "null" | "unknown";

export abstract class SQLType {

    abstract readonly category: TypeCategory;

    /** For keys and default values. Use getAssignmentProblem to check values. */
    abstract canCastTo(type2: SQLType): boolean;

    abstract toString(): string;

    abstract getBaseTypeName(): string;

    abstract getSQLiteType(): string;

    /** MySQL stores boolean values in columns of type tinyint(1). */
    isBooleanLike(): boolean {
        return this.category == "boolean";
    }

    isNumber(): boolean {
        return this.category == "integer" || this.category == "float";
    }

}

export class SQLBaseType extends SQLType {

    static baseTypes: SQLBaseType[] = [];
    static baseTypeMap: Map<string, SQLBaseType> = new Map();

    constructor(public name: string, public readonly category: TypeCategory, public parameterDescriptions: string[],
        public checkFunction: CheckFunction = () => "") {
        super();
    }

    static fromConstantType(tt: TokenType): SQLBaseType {
        switch (tt) {
            case TokenType.stringConstant:
            case TokenType.charConstant:
                return this.baseTypeMap.get("text");
            case TokenType.integerConstant:
                return this.baseTypeMap.get("integer");
            case TokenType.floatingPointConstant:
                return this.baseTypeMap.get("float");
            case TokenType.booleanConstant:
                return this.baseTypeMap.get("boolean");
            case TokenType.blobConstant:
                return this.baseTypeMap.get("blob");
            case TokenType.keywordNull:
                return this.baseTypeMap.get("null");
        }
    }

    getBaseTypeName(): string {
        return this.name;
    }

    toString(): string {
        return this.name;
    }

    getSQLiteType(): string {
        return this.toString();
    }

    /** Returns undefined if there's no such type. */
    static getBaseType(name: string): SQLBaseType | undefined {
        if (name == null) return undefined;
        name = name.toLowerCase();
        return this.baseTypeMap.get(typeAliases[name] ?? name);
    }

    static addBaseTypes(baseTypes: SQLBaseType[]) {
        SQLBaseType.baseTypes = SQLBaseType.baseTypes.concat(baseTypes);
        baseTypes.forEach(t => SQLBaseType.baseTypeMap.set(t.name, t));
    }

    canCastTo(type2: SQLType): boolean {
        let from = this.category;
        let to = type2.category;

        if (from == to || from == "unknown" || to == "unknown" || from == "null") return true;

        switch (from) {
            case "integer":
                return to == "float";
            case "text":
                return this.name == "text" && ["date", "time", "datetime", "blob"].includes(to);
            case "boolean":
                return to == "text" || ["decimal", "numeric"].includes(type2.getBaseTypeName());
            default:
                return false;
        }
    }

}

export class SQLNumberEnumType extends SQLBaseType {

    isInteger: boolean;

    constructor(public values: number[]) {
        super("NumberEnum", values.every(v => Number.isInteger(v)) ? "integer" : "float", [],
            (ci, pv) => `check(${ci} in (${values.join(', ')}))`);

        this.isInteger = this.category == "integer";
        this.name = this.isInteger ? "integerEnum" : "floatEnum";
    }

    toString(): string {
        return this.values.length == 0 ? "enum" : "enum (" + this.values.join(", ") + ")";
    }

    getBaseTypeName(): string {
        return "enum";
    }

    getSQLiteType(): string {
        return this.isInteger ? "integerEnum" : "realEnum";
    }

}


export class SQLTextEnumType extends SQLBaseType {

    /** @param values without quotes */
    constructor(public values: string[]) {
        super("textEnum", "text", [], (ci, pv) => `check(${ci} in (${values.map(v => stringToLiteral(v)).join(', ')}))`)
    }

    canCastTo(type2: SQLType): boolean {
        return type2.category == "text" || type2.category == "unknown";
    }

    toString(): string {
        // values are unknown if it's the type of a view's column
        return this.values.length == 0 ? "enum" : "enum (" + this.values.map(v => stringToLiteral(v)).join(", ") + ")";
    }

    getBaseTypeName(): string {
        return "enum";
    }

    getSQLiteType(): string {
        return "textEnum";
    }

}

/**
 * SQLite doesn't store types for computed columns of views, and columns of imported databases may have no type or one which
 * isn't known here. Such a type is compatible with all others.
 */
export class SQLUnknownType extends SQLBaseType {

    constructor(name: string = "") {
        super(name, "unknown", []);
    }

    getBaseTypeName(): string {
        return "unknown";
    }

}

/**
 * Checks if a constant can be used as default value of a column.
 */
export function defaultValueFits(constantType: SQLBaseType, value: string, columnType: SQLType): boolean {
    let baseType: SQLBaseType = columnType instanceof SQLDerivedType ? columnType.baseType : <SQLBaseType>columnType;
    if (constantType == null || baseType == null || constantType.name == "null") return true;

    if (baseType instanceof SQLTextEnumType) return baseType.values.indexOf(value) >= 0;
    if (baseType instanceof SQLNumberEnumType) return baseType.values.indexOf(Number(value)) >= 0;

    // as in MySQL boolean values are the numbers 0 and 1
    if (baseType.category == "boolean" && constantType.category == "integer") return value == "0" || value == "1";
    if (constantType.category == "boolean" && baseType.isNumber()) return true;

    return constantType.canCastTo(baseType);
}

export class SQLDerivedType extends SQLType {

    name: string;

    constructor(public baseType: SQLBaseType, public parameterValues: number[]) {
        super();
        let parameters = parameterValues.join(", ");
        this.name = baseType.name + "(" + parameters + ")";
    }

    get category(): TypeCategory {
        return this.baseType.category;
    }

    isBooleanLike(): boolean {
        return super.isBooleanLike() || this.name == "tinyint(1)";
    }

    toString(): string {
        return this.name;
    }

    getBaseTypeName(): string {
        return this.baseType.name;
    }

    getSQLiteType(): string {
        return this.baseType.getSQLiteType();
    }

    canCastTo(type2: SQLType): boolean {
        return this.baseType.canCastTo(type2);
    }

}

let checkLength: CheckFunction = (ci, pv) => `check(length(${ci}) <= ${Math.max(pv[0], 1)})`;
let checkInteger: CheckFunction = (ci, pv) => `check(round(${ci}) = ${ci})`;
let checkDateTime: CheckFunction = (ci, pv) => `check(isDateTime(${ci}))`;

let precisionAndScale = ["Gesamtzahl der Stellen", "Nachkommastellen"];
let secondsPrecision = ["Nachkommastellen der Sekunden"];

SQLBaseType.addBaseTypes([
    new SQLBaseType("varchar", "text", ["Maximale Länge"], checkLength),
    new SQLBaseType("char", "text", ["Maximale Länge"], checkLength),
    ...["text", "tinytext", "mediumtext", "longtext"].map(name => new SQLBaseType(name, "text", ["Maximale Länge"])),

    new SQLBaseType("time", "time", secondsPrecision, (ci, pv) => `check(isTime(${ci}))`),
    new SQLBaseType("date", "date", [], (ci, pv) => `check(isDate(${ci}))`),
    new SQLBaseType("datetime", "datetime", secondsPrecision, checkDateTime),
    new SQLBaseType("timestamp", "datetime", secondsPrecision, checkDateTime),

    new SQLBaseType("boolean", "boolean", [], (ci, pv) => `check(${ci} == 0 or ${ci} == 1)`),
    new SQLBaseType("null", "null", []),

    ...["decimal", "numeric", "double", "real", "float"].map(name => new SQLBaseType(name, "float", precisionAndScale)),
    ...["int", "integer", "tinyint", "smallint", "mediumint", "bigint"]
        .map(name => new SQLBaseType(name, "integer", ["Maximale Anzahl der Stellen"], checkInteger)),

    new SQLBaseType("blob", "blob", ["Maximale Länge"])
]);

/** Other names of the data types above, most of them are used by MySQL. */
const typeAliases: { [alias: string]: string } = {
    "char": "varchar", "character": "varchar", "nchar": "varchar", "nvarchar": "varchar", "varchar2": "varchar",
    "clob": "text", "json": "text", "jsonb": "text", "uuid": "text", "xml": "text",
    "tinyblob": "blob", "mediumblob": "blob", "longblob": "blob", "binary": "blob", "varbinary": "blob", "bytea": "blob",
    "bool": "boolean",
    "dec": "decimal", "fixed": "decimal", "number": "numeric", "num": "numeric", "float4": "float", "float8": "double",
    "int1": "tinyint", "int2": "smallint", "int3": "mediumint", "middleint": "mediumint", "int4": "int", "int8": "bigint", "year": "int"
}

const arithmeticOperators: TokenType[] = [TokenType.plus, TokenType.minus, TokenType.multiplication, TokenType.division, TokenType.modulo];

/**
 * Result of an operator or method. Although standard SQL doesn't allow it, SQLite is able to calculate with operands of most types,
 * so a type mismatch is only a warning. The exception are comparisons between texts and numbers: they are a common mistake
 * and SQLite returns surprising results.
 */
export type OperationResult = {
    type: SQLType,
    problem?: ErrorLevel
}

function type(name: string): SQLBaseType {
    return SQLBaseType.baseTypeMap.get(name);
}

export function getComparisonProblem(left: SQLType, right: SQLType): ErrorLevel | undefined {
    let c1 = left.category;
    let c2 = right.category;

    if (c1 == c2 || [c1, c2].some(c => c == "null" || c == "unknown")) return undefined;
    if (left.isNumber() && right.isNumber()) return undefined;
    if (left.isBooleanLike() && right.isBooleanLike()) return undefined;

    // dates are written as string constants
    let isTemporal = (c: TypeCategory) => ["date", "time", "datetime"].includes(c);
    if (c1 == "text" && isTemporal(c2) || c2 == "text" && isTemporal(c1)) return undefined;
    if ([c1, c2].every(c => c == "date" || c == "datetime")) return undefined;

    if (c1 == "text" && right.isNumber() || c2 == "text" && left.isNumber()) return "error";
    return "warning";
}

/** For and, or, not, where, having, ... */
export function getConditionProblem(condition: SQLType): ErrorLevel | undefined {
    return condition.isBooleanLike() || condition.category == "null" || condition.category == "unknown" ? undefined : "warning";
}

export function getBinaryResult(operator: TokenType, left: SQLType, right: SQLType): OperationResult {
    let isUnknown = (t: SQLType) => t.category == "null" || t.category == "unknown";

    if (arithmeticOperators.includes(operator)) {
        let problem: ErrorLevel | undefined = [left, right].every(t => t.isNumber() || isUnknown(t)) ? undefined : "warning";
        return { type: getArithmeticType(left, right), problem: problem };
    }

    switch (operator) {
        case TokenType.concatenation:
            return { type: type("text") };
        case TokenType.keywordAnd:
        case TokenType.keywordOr:
            return { type: type("boolean"), problem: getConditionProblem(left) ?? getConditionProblem(right) };
        case TokenType.keywordLike:
        case TokenType.keywordNotLike: {
            let isText = (t: SQLType) => t.category == "text" || isUnknown(t);
            let problem: ErrorLevel | undefined = isText(left) && isText(right) ? undefined
                : left.isNumber() || right.isNumber() ? "error" : "warning";
            return { type: type("boolean"), problem: problem };
        }
        default:
            return { type: type("boolean"), problem: getComparisonProblem(left, right) };
    }
}

function getArithmeticType(left: SQLType, right: SQLType): SQLType {
    let numbers = [left, right].filter(t => t.isNumber());
    if (numbers.length == 0) return type(left.category == "unknown" || right.category == "unknown" ? "double" : "integer");

    let floats = numbers.filter(t => t.category == "float");
    if (floats.length == 0) return type(numbers.some(t => t.getBaseTypeName() == "bigint") ? "bigint" : "integer");
    if (floats.some(t => t.getBaseTypeName() != "decimal" && t.getBaseTypeName() != "numeric")) return type("double");
    return floats[0];
}

export function getUnaryResult(operator: TokenType, operand: SQLType): OperationResult {
    let isUnknown = operand.category == "null" || operand.category == "unknown";
    switch (operator) {
        case TokenType.isNull:
        case TokenType.isNotNull:
            return { type: type("boolean") };
        case TokenType.keywordNot:
            return { type: type("boolean"), problem: getConditionProblem(operand) };
        default: {  // + and -
            let isValid = operand.isNumber() || isUnknown;
            return { type: isValid ? operand : type("integer"), problem: isValid ? undefined : "warning" };
        }
    }
}

/** Is it possible to store a value of the given type in a column? Constants need additional checks. */
export function getAssignmentProblem(valueType: SQLType, columnType: SQLType): ErrorLevel | undefined {
    if (columnType.category == "blob" && valueType.category == "text") return undefined;
    if (valueType.category == "float" && columnType.category == "integer") return "warning";
    // the check constraints of the types would reject the value
    let isDate = (c: TypeCategory) => c == "date" || c == "datetime";
    if (valueType.category != columnType.category && isDate(valueType.category) && isDate(columnType.category)) return "error";
    return getComparisonProblem(valueType, columnType);
}

/** Common type of several values, e.g. the branches of case. Returns the first types which don't match. */
export function getCommonType(types: SQLType[]): { type: SQLType, mismatch?: SQLType[] } {
    let known = types.filter(t => t != null && t.category != "null");
    if (known.length == 0) return { type: types.length > 0 && types.every(t => t != null) ? type("null") : null };

    let common = known[0];
    for (let t of known.slice(1)) {
        if (getComparisonProblem(common, t) != null) return { type: common, mismatch: [common, t] };
        if (common.category == "unknown" || common.isNumber() && t.category == "float" && common.category == "integer") common = t;
        if (common.category == "text" && common.toString() != t.toString()) common = t.category == "text" ? type("text") : t;
    }
    return { type: common };
}
