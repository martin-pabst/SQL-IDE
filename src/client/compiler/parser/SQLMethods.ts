import type { ErrorLevel } from "../lexer/Lexer.js";
import { getCommonType, SQLBaseType, SQLType, SQLUnknownType } from "./SQLTypes.js";

/**
 * - any: no check
 * - same: all operands of this kind should have the same type, which is the type of the result, too
 * - temporal: date, datetime, time or a text like '2025-01-31' or 'now'
 */
type ParameterKind = "any" | "same" | "text" | "number" | "boolean" | "temporal";

export type SQLMethodParameter = {
    identifier: string,
    kind: ParameterKind,
    isOptional: boolean,
    isRepeatable: boolean
}

type MethodKind = "scalar" | "aggregate" | "window";

export type SQLMethod = {
    identifier: string,
    kind: MethodKind,
    returnType: string,
    parameters: SQLMethodParameter[],
    signature: string
}

/**
 * <name>(<parameter>: <kind>) -> <data type of the result>
 * ? stands for an optional parameter, * for any number of parameters (at least 0).
 */
const scalarMethods = `
    abs(x: number) -> same
    round(x: number) -> integer
    round(x: number, digits: number) -> float
    trunc(x: number) -> integer
    truncate(x: number, digits: number) -> float
    floor(x: number) -> integer
    ceil(x: number) -> integer
    ceiling(x: number) -> integer
    sign(x: number) -> integer
    mod(x: number, y: number) -> same
    sqrt(x: number) -> double
    power(x: number, y: number) -> double
    pow(x: number, y: number) -> double
    exp(x: number) -> double
    ln(x: number) -> double
    log(x: number, y?: number) -> double
    log2(x: number) -> double
    log10(x: number) -> double
    pi() -> double
    sin(x: number) -> double
    cos(x: number) -> double
    tan(x: number) -> double
    asin(x: number) -> double
    acos(x: number) -> double
    atan(x: number) -> double
    atan2(x: number, y: number) -> double
    radians(x: number) -> double
    degrees(x: number) -> double
    random() -> integer

    coalesce(a: same, b: same, c*: same) -> same
    ifnull(a: same, b: same) -> same
    nullif(a: same, b: same) -> same
    iif(condition: boolean, a: same, b?: same) -> same
    if(condition: boolean, a: same, b?: same) -> same
    max(a: same, b: same, c*: same) -> same
    min(a: same, b: same, c*: same) -> same
    greatest(a: same, b: same, c*: same) -> same
    least(a: same, b: same, c*: same) -> same

    concat(a: any, b*: any) -> text
    concat_ws(separator: text, a: any, b*: any) -> text
    upper(s: text) -> text
    ucase(s: text) -> text
    lower(s: text) -> text
    lcase(s: text) -> text
    length(s: text) -> integer
    char_length(s: text) -> integer
    character_length(s: text) -> integer
    substr(s: text, from: number, count?: number) -> text
    substring(s: text, from: number, count?: number) -> text
    left(s: text, count: number) -> text
    right(s: text, count: number) -> text
    trim(s: text, characters?: text) -> text
    ltrim(s: text, characters?: text) -> text
    rtrim(s: text, characters?: text) -> text
    lpad(s: text, length: number, fill: text) -> text
    rpad(s: text, length: number, fill: text) -> text
    replace(s: text, from: text, to: text) -> text
    instr(s: text, search: text) -> integer
    position(search: text, s: text) -> integer
    reverse(s: text) -> text
    repeat(s: text, count: number) -> text
    char(code: number, code2*: number) -> text
    unicode(s: text) -> integer
    printf(format: text, a*: any) -> text
    format(format: text, a*: any) -> text
    hex(x: any) -> text
    quote(x: any) -> text
    typeof(x: any) -> text

    now() -> datetime
    curdate() -> date
    curtime() -> time
    current_date() -> date
    current_time() -> time
    current_timestamp() -> datetime
    date(d?: temporal, modifier*: text) -> date
    time(d?: temporal, modifier*: text) -> time
    datetime(d?: temporal, modifier*: text) -> datetime
    julianday(d?: temporal, modifier*: text) -> double
    unixepoch(d?: temporal, modifier*: text) -> integer
    strftime(format: text, d?: temporal, modifier*: text) -> text
    timediff(a: temporal, b: temporal) -> text
    datediff(a: temporal, b: temporal) -> integer
    year(d: temporal) -> integer
    month(d: temporal) -> integer
    day(d: temporal) -> integer
    hour(d: temporal) -> integer
    minute(d: temporal) -> integer
    second(d: temporal) -> integer
    weekday(d: temporal) -> integer
    dayofweek(d: temporal) -> integer
    time_to_sec(t: temporal) -> integer
    sec_to_time(seconds: number) -> time

    last_insert_rowid() -> integer
    changes() -> integer
    total_changes() -> integer
    sqlite_version() -> text
    randomblob(length: number) -> unknown
    zeroblob(length: number) -> unknown
    octet_length(x: any) -> integer
    glob(pattern: text, s: text) -> boolean
    like(pattern: text, s: text, escape?: text) -> boolean
    json(x: any) -> text
    json_valid(x: any) -> boolean
    json_array(a*: any) -> text
    json_object(a*: any) -> text
    json_extract(x: any, path: text, path2*: text) -> unknown
    json_array_length(x: any, path?: text) -> integer
    json_type(x: any, path?: text) -> text
`;

const aggregateMethods = `
    count(a?: any) -> integer
    sum(x: number) -> same
    total(x: number) -> double
    avg(x: number) -> double
    max(a: same) -> same
    min(a: same) -> same
    group_concat(a: any, separator?: text) -> text
    string_agg(a: any, separator: text) -> text
    json_group_array(a: any) -> text
    json_group_object(a: any, b: any) -> text
`;

const windowMethods = `
    row_number() -> integer
    rank() -> integer
    dense_rank() -> integer
    percent_rank() -> double
    cume_dist() -> double
    ntile(n: number) -> integer
    lag(a: same, offset?: number, default?: same) -> same
    lead(a: same, offset?: number, default?: same) -> same
    first_value(a: same) -> same
    last_value(a: same) -> same
    nth_value(a: same, n: number) -> same
`;

const methods: SQLMethod[] = [
    ...parseMethods(scalarMethods, "scalar"), ...parseMethods(aggregateMethods, "aggregate"), ...parseMethods(windowMethods, "window")
];

function parseMethods(text: string, kind: MethodKind): SQLMethod[] {
    return text.split("\n").map(line => line.trim()).filter(line => line != "").map(line => {
        let [, identifier, parameters, returnType] = line.match(/^(\w+)\((.*)\) -> (\w+)$/);
        return {
            identifier: identifier, kind: kind, returnType: returnType, signature: line,
            parameters: parameters == "" ? [] : parameters.split(", ").map(parameter => {
                let [, name, quantifier, parameterKind] = parameter.match(/^(\w+)([?*]?): (\w+)$/);
                return {
                    identifier: name, kind: <ParameterKind>parameterKind, isOptional: quantifier != "", isRepeatable: quantifier == "*"
                };
            })
        }
    });
}

export function getMethods(identifier: string): SQLMethod[] {
    return methods.filter(m => m.identifier == identifier.toLowerCase());
}

/** max and min with several operands are no aggregate functions. */
export function isAggregateFunction(identifier: string, operandCount: number): boolean {
    let candidates = getMethods(identifier);
    return (candidates.find(m => acceptsCount(m, operandCount)) ?? candidates[0])?.kind == "aggregate";
}

function acceptsCount(method: SQLMethod, count: number): boolean {
    return count >= method.parameters.filter(p => !p.isOptional).length
        && (count <= method.parameters.length || method.parameters.some(p => p.isRepeatable));
}

export function findMethod(identifier: string, operandCount: number): SQLMethod | undefined {
    return getMethods(identifier).find(m => acceptsCount(m, operandCount));
}

function getOperandProblem(kind: ParameterKind, type: SQLType): ErrorLevel | undefined {
    if (type == null || type.category == "null" || type.category == "unknown") return undefined;
    switch (kind) {
        case "text":
            return type.category == "text" ? undefined : "warning";
        case "number":
            return type.isNumber() ? undefined : "warning";
        case "boolean":
            return type.isBooleanLike() ? undefined : "warning";
        case "temporal":
            return ["date", "time", "datetime", "text"].includes(type.category) ? undefined : "warning";
        default:
            return undefined;
    }
}

/** @param operandTypes null if the type of an operand can't be determined because of an error */
export function getMethodResult(method: SQLMethod, operandTypes: (SQLType | null)[]): { type: SQLType, problem?: ErrorLevel } {
    let problem: ErrorLevel | undefined;
    let sameTypes: SQLType[] = [];

    operandTypes.forEach((type, i) => {
        let parameter = method.parameters[Math.min(i, method.parameters.length - 1)];
        problem ??= getOperandProblem(parameter.kind, type);
        if (parameter.kind == "same") sameTypes.push(type);
    });

    let common = getCommonType(sameTypes);
    if (common.mismatch != null) problem ??= "warning";

    let resultType: SQLType;
    switch (method.returnType) {
        case "unknown":
            resultType = new SQLUnknownType();
            break;
        case "same":
            if (sameTypes.length > 0) {
                resultType = common.type;
            } else {    // e.g. abs, sum
                let numbers = operandTypes.filter(t => t?.isNumber());
                resultType = numbers.find(t => t.category == "float") ?? numbers[0]
                    ?? operandTypes.find(t => t?.category == "unknown") ?? SQLBaseType.getBaseType("integer");
            }
            break;
        default:
            resultType = SQLBaseType.getBaseType(method.returnType);
    }
    return { type: resultType, problem: problem };
}
