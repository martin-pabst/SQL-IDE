import { LexerMessages } from "./LexerMessages.js";

export enum TokenType {
    identifier,
    // constants
    integerConstant,
    floatingPointConstant,
    booleanConstant,
    stringConstant,
    charConstant,
    blobConstant, // x'41'
    true,
    false,
    // keywords
    keywordDistinct,
    keywordTo,
    keywordAlter,
    keywordCommit,
    keywordAdd,
    keywordDelete,
    keywordSelect,
    keywordInsert,
    keywordInto,
    keywordValues,
    keywordUpdate,
    keywordSet,
    keywordCreate,
    keywordReferences,
    keywordPrimary,
    keywordForeign,
    keywordTable,
    keywordDrop,
    keywordUnique,
    keywordIndex,
    keywordConstraint,
    keywordFrom,
    keywordWhere,
    keywordGroup,
    keywordBy,
    keywordHaving,
    keywordOrder,
    keywordIs,
    keywordNull,
    keywordUnion,
    keywordBetween,
    keywordNotBetween,
    keywordNotLike,

    keywordOr,
    keywordAnd,
    keywordNot,

    keywordJoin,
    keywordNatural,
    keywordLeft,
    keywordCross,
    keywordInner,
    keywordOuter,
    keywordOn,
    keywordAs,
    keywordLimit,
    keywordOffset,
    keywordIn,
    keywordNotIn,
    keywordLike,
    keywordCollate,
    keywordDefault,
    
    keywordExists,
    keywordAll,
    keywordExcept,
    keywordIntersect,
    keywordUsing,
    keywordCase,
    keywordWhen,
    keywordThen,
    keywordElse,
    keywordEscape,

    // brackets
    leftBracket, // ()
    rightBracket,
    leftSquareBracket, // []
    rightSquareBracket,
    leftCurlyBracket, // {}
    rightCurlyBracket,
    leftRightSquareBracket, // []
    
    // binary operators
    dot, //.
    modulo,
    minus, plus, multiplication, division,
    singleQuote, doubleQuote, // ', "
    identifierQuote,
    lower, greater, lowerOrEqual, greaterOrEqual, 
    concatenation,    
    equal,
    notEqual,

    // semicolon
    semicolon, // ;

    colon, // :

    // comma
    comma, // ,

    // backslash
    backslash,

    // |
    pipe,

    // &, ~, ^
    ampersand, tilde, caret,

    // @
    at,

    // #
    hash,

    // whitespace
    space,

    tab,

    // newline
    newline,

    // line feed
    linefeed,

    // only lexer-internal
    identifierChar,  // none of the special chars above a..zA..Z_Äö...

    // Comment
    comment,

    exclamationMark, // !

    endofSourcecode, // will be generated after sourcecode end
    
    // Program statement types:
    
    // additional AST node types
    keywordView,
    cast,
    windowDefinition,
    dropIndex,
    constantNode,
    callMethod,
    unaryOp,
    binaryOp,
    table,
    subquery,
    list,
    column,
    columnDef,
    allColumns, // *
    isNull,
    isNot, // used by lexer to lex "is not null" into one token
    isNotNull,
    omittedeStatement
}

/** Texts depending on the language are getters, because the language may change after this module has been loaded. */
export var TokenTypeReadable: {[tt: number]: string} = {
    get [TokenType.identifier]() { return LexerMessages.Identifier() },
    // constants
    get [TokenType.integerConstant]() { return LexerMessages.IntegerConstant() },
    get [TokenType.floatingPointConstant]() { return LexerMessages.FloatingPointConstant() },
    get [TokenType.booleanConstant]() { return LexerMessages.BooleanConstant() },
    get [TokenType.stringConstant]() { return LexerMessages.StringConstant() },
    get [TokenType.charConstant]() { return LexerMessages.CharConstant() },
    get [TokenType.blobConstant]() { return LexerMessages.BlobConstant() },
    [TokenType.true]: "true",
    [TokenType.false]: "false",
    // keywords
    [TokenType.keywordDistinct]: "distinct",
    [TokenType.keywordTo]: "to",
    [TokenType.keywordAlter]: "alter",
    [TokenType.keywordCommit]: "commit",
    [TokenType.keywordAdd]: "add",
    [TokenType.keywordDelete]: "delete",
    [TokenType.keywordSelect]: "select",
    [TokenType.keywordInsert]: "insert",
    [TokenType.keywordInto]: "into",
    [TokenType.keywordValues]: "values",
    [TokenType.keywordUpdate]: "update",
    [TokenType.keywordSet]: "set",
    [TokenType.keywordCreate]: "create",
    [TokenType.keywordReferences]: "references",
    [TokenType.keywordPrimary]: "primary",
    [TokenType.keywordForeign]: "foreign",
    [TokenType.keywordTable]: "table",
    [TokenType.keywordDrop]: "drop",
    [TokenType.keywordUnique]: "unique",
    [TokenType.keywordIndex]: "index",
    [TokenType.keywordConstraint]: "constraint",
    [TokenType.keywordFrom]: "from",
    [TokenType.keywordWhere]: "where",
    [TokenType.keywordGroup]: "group",
    [TokenType.keywordBy]: "by",
    [TokenType.keywordHaving]: "having",
    [TokenType.keywordOrder]: "order",
    [TokenType.keywordIs]: "is",
    [TokenType.keywordNull]: "null",
    [TokenType.keywordUnion]: "union",
    [TokenType.keywordBetween]: "between",
    [TokenType.keywordNotBetween]: "not between", 
    [TokenType.keywordNotLike]: "not like", 


    [TokenType.keywordAnd]: "and",
    [TokenType.keywordOr]: "or",
    [TokenType.keywordNot]: "not",

    [TokenType.keywordJoin]: "join",
    [TokenType.keywordNatural]: "natural",
    [TokenType.keywordLeft]: "left",
    [TokenType.keywordCross]: "cross",
    [TokenType.keywordInner]: "inner",
    [TokenType.keywordOuter]: "outer",
    [TokenType.keywordOn]: "on",
    [TokenType.keywordAs]: "as",
    [TokenType.keywordLimit]: "limit",
    [TokenType.keywordOffset]: "offset",
    [TokenType.keywordIn]: "in",
    [TokenType.keywordNotIn]: "not in",
    [TokenType.keywordLike]: "like",
    [TokenType.keywordCollate]: "collate",
    [TokenType.keywordDefault]: "default",
    [TokenType.keywordExists]: "exists",
    [TokenType.keywordAll]: "all",
    [TokenType.keywordExcept]: "except",
    [TokenType.keywordIntersect]: "intersect",
    [TokenType.keywordUsing]: "using",
    [TokenType.keywordCase]: "case",
    [TokenType.keywordWhen]: "when",
    [TokenType.keywordThen]: "then",
    [TokenType.keywordElse]: "else",
    [TokenType.keywordEscape]: "escape",

    // brackets
    [TokenType.leftBracket]: "(", // ()
    [TokenType.rightBracket]: ")",
    [TokenType.leftSquareBracket]: "[", // []
    [TokenType.rightSquareBracket]: "]",
    [TokenType.leftCurlyBracket]: "{", // {}
    [TokenType.rightCurlyBracket]: "}",
    [TokenType.leftRightSquareBracket]: "[]", 
    
    // operators
    [TokenType.dot]: ".", //.
    [TokenType.minus]: "-", 
    [TokenType.modulo]: "%", 
    [TokenType.plus]: "+", 
    [TokenType.multiplication]: "*", 
    [TokenType.division]: "/",
    [TokenType.singleQuote]: "'", 
    [TokenType.doubleQuote]: "\"", // ']: "", "
    [TokenType.identifierQuote]: "`",
    [TokenType.lower]: "<", 
    [TokenType.greater]: ">",
    [TokenType.equal]: "=", 
    [TokenType.lowerOrEqual]: "<=", 
    [TokenType.greaterOrEqual]: ">=", 
    [TokenType.notEqual]: "<>",
    [TokenType.concatenation]: "||", 
    [TokenType.isNull]: "is null",
    [TokenType.isNot]: "is not",
    [TokenType.isNotNull]: "is not null",
    [TokenType.exclamationMark]: "!",
    
    // semicolon
    [TokenType.semicolon]: ";", // ;
    [TokenType.colon]: ":", // ;

    // comma
    [TokenType.comma]: ",", 

    // backslash
    [TokenType.backslash]: "\\",

    // at
    [TokenType.at]: "@",

    // hash
    [TokenType.hash]: "#",
    
    // pipe
    [TokenType.pipe]: "|",

    [TokenType.ampersand]: "&",
    [TokenType.tilde]: "~",
    [TokenType.caret]: "^",

    // whitespace
    get [TokenType.space]() { return LexerMessages.Space() },
    get [TokenType.tab]() { return LexerMessages.Tab() },

    // newline
    get [TokenType.newline]() { return LexerMessages.Newline() },

    // only lexer-internal
    get [TokenType.identifierChar]() { return LexerMessages.IdentifierChar() },  // none of the special chars above a..zA..Z_Äö...

    // Comment
    get [TokenType.comment]() { return LexerMessages.Comment() },

    get [TokenType.endofSourcecode]() { return LexerMessages.EndOfProgram() }

}

export var specialCharList: {[keyword: string]:TokenType} = {
    '(': TokenType.leftBracket, // ()
    ')': TokenType.rightBracket,
    '[': TokenType.leftSquareBracket, // []
    ']': TokenType.rightSquareBracket,
    '{': TokenType.leftCurlyBracket, // {}
    '}': TokenType.rightCurlyBracket,
    
    '!': TokenType.exclamationMark, // !

    // operators
    '.': TokenType.dot, //.
    ',': TokenType.comma, //.
    '-': TokenType.minus,
    '%': TokenType.modulo,
    '+': TokenType.plus, 
    '*': TokenType.multiplication, 
    '/': TokenType.division,
    '\\': TokenType.backslash,
    '@': TokenType.at,
    '#': TokenType.hash,
    '|': TokenType.pipe,
    '&': TokenType.ampersand,
    '~': TokenType.tilde,
    '^': TokenType.caret,
    '\'': TokenType.singleQuote, 
    '"': TokenType.doubleQuote, // ', "
    '`': TokenType.identifierQuote, // ', "
    "<": TokenType.lower,
    ">": TokenType.greater,
    "=": TokenType.equal,
    "<>": TokenType.notEqual,
    
    ';': TokenType.semicolon, // ;
    ':': TokenType.colon, // ;

    // whitespace
    ' ': TokenType.space,
    '\t': TokenType.tab,
    // Text which has been copied from web pages may contain special spaces. SQLite doesn't know them (see Lexer.lexSpace).
    '\u00a0': TokenType.space,
    '\u2009': TokenType.space,
    '\u202f': TokenType.space,
    '\u200b': TokenType.space,
    '\ufeff': TokenType.space,

    // newline
    '\n': TokenType.newline,
    '\r': TokenType.linefeed
}

/**
 * Only words which are reserved in standard SQL or which would make the grammar ambiguous are keywords. All others (e.g. start,
 * comment, first, key, view, end) are often used as identifiers, so the parser recognizes them by their position (see
 * Parser.comesWord).
 */
export var keywordList: {[keyword: string]:TokenType} = {
    "distinct": TokenType.keywordDistinct,
    "to": TokenType.keywordTo,
    "alter": TokenType.keywordAlter,
    "commit": TokenType.keywordCommit,
    "add": TokenType.keywordAdd,
    "delete": TokenType.keywordDelete,
    "select": TokenType.keywordSelect,
    "insert": TokenType.keywordInsert,
    "into": TokenType.keywordInto,
    "values": TokenType.keywordValues,
    "update": TokenType.keywordUpdate,
    "set": TokenType.keywordSet,
    "create": TokenType.keywordCreate,
    "references": TokenType.keywordReferences,
    "primary": TokenType.keywordPrimary,
    "foreign": TokenType.keywordForeign,
    "table": TokenType.keywordTable,
    "drop": TokenType.keywordDrop,
    "unique": TokenType.keywordUnique,
    "index": TokenType.keywordIndex,
    "constraint": TokenType.keywordConstraint,
    "from": TokenType.keywordFrom,
    "where": TokenType.keywordWhere,
    "true": TokenType.true,
    "false": TokenType.false,
    "group": TokenType.keywordGroup,
    "by": TokenType.keywordBy,
    "having": TokenType.keywordHaving,
    "order": TokenType.keywordOrder,
    "is": TokenType.keywordIs,
    "null": TokenType.keywordNull,
    "union": TokenType.keywordUnion,
    "between": TokenType.keywordBetween,

    "or": TokenType.keywordOr,
    "and": TokenType.keywordAnd,
    "not": TokenType.keywordNot,

    "join": TokenType.keywordJoin,
    "natural": TokenType.keywordNatural,
    "left": TokenType.keywordLeft,
    "cross": TokenType.keywordCross,
    "inner": TokenType.keywordInner,
    "outer": TokenType.keywordOuter,
    "on": TokenType.keywordOn,
    "as": TokenType.keywordAs,
    "limit": TokenType.keywordLimit,
    "offset": TokenType.keywordOffset,
    "in": TokenType.keywordIn,
    "not in": TokenType.keywordNotIn,
    "not between": TokenType.keywordNotBetween, 
    "like": TokenType.keywordLike,
    "collate": TokenType.keywordCollate,
    "default": TokenType.keywordDefault,
    "exists": TokenType.keywordExists,
    "all": TokenType.keywordAll,
    "except": TokenType.keywordExcept,
    "intersect": TokenType.keywordIntersect,
    "using": TokenType.keywordUsing,
    "case": TokenType.keywordCase,
    "when": TokenType.keywordWhen,
    "then": TokenType.keywordThen,
    "else": TokenType.keywordElse,
    "escape": TokenType.keywordEscape
};

/** Escape sequences of MySQL. In front of all other characters MySQL ignores the backslash, except for \% and \_ (see Lexer). */
export var EscapeSequenceList: {[keyword: string]:string} = {
    "0": "\0",
    "b": "\b",
    "Z": "\x1a",
    "n": "\n",
    "r": "\r",
    "t": "\t",
    "\"": "\"",
    "'": "'",
    "\\": "\\"
}

export type TextPosition = {
    line: number,
    column: number, 
    length: number,

    // only if a token consists of several lines (string constant with line breaks, "is not" with a line break in between, ...):
    endLine?: number,
    endColumn?: number,

    // indices in the source text, only for positions of tokens (see StatementTranslator)
    offset?: number,
    endOffset?: number
}

export type TextPositionWithoutLength = {
    line: number,
    column: number
}

export type Token = {
    tt: TokenType,
    value: string|number|boolean,
    position: TextPosition,
    raw: string,            // source text
    sqliteText?: string,    // if SQLite doesn't understand the source text, e.g. 'O\'Hara'
    commentBefore?: Token,
    isDoubleQuotedIdentifier?: boolean,
    isQuotedIdentifier?: boolean    // enclosed in ` or "
}

export type TokenList = Token[];

function tokenToString(t: Token){
    return "<div><span style='font-weight: bold'>" + TokenType[t.tt] + "</span>" +
            "<span style='color: blue'> &nbsp;'" + t.value + "'</span> (l&nbsp;" + t.position.line + ", c&nbsp;" + t.position.column + ")</div>";
}
 
export function tokenListToString(tl: TokenList):string{
    let s = "";
    for(let t of tl){
        s += tokenToString(t) + "\n";
    }
    return s;
}