import { TokenList, specialCharList, TokenType, Token, EscapeSequenceList, keywordList, TextPosition, TokenTypeReadable } from "./Token.js";
import { LexerMessages } from "./LexerMessages.js";
import { quoteIdentifier, stringToLiteral } from "../parser/SQLQuoting.js";

export type ErrorLevel = "info" | "error" | "warning";

export type Error = {
    position: TextPosition,
    text: string,
    level: ErrorLevel
}

type TokenStart = { pos: number, line: number, column: number };

export class Lexer {

    tokenList: TokenList;
    nonSpaceLastTokenType: TokenType;   // comments don't count, too
    nonSpaceLastToken: Token;

    errorList: Error[];
    pos: number;
    line: number;
    column: number;

    /** empty string at the end of the source text */
    currentChar: string;
    nextChar: string;

    input: string;

    spaceTokens: TokenType[] = [
        TokenType.space, TokenType.tab, TokenType.newline
    ];

    bracketStack: TokenType[];
    bracketError: string;
    correspondingBracket: { [key: number]: TokenType } = {};

    tokenTypesToMerge: { first: TokenType, second: TokenType, merged: TokenType }[] = [
        { first: TokenType.keywordNot, second: TokenType.keywordIn, merged: TokenType.keywordNotIn },
        { first: TokenType.keywordNot, second: TokenType.keywordBetween, merged: TokenType.keywordNotBetween },
        { first: TokenType.keywordNot, second: TokenType.keywordLike, merged: TokenType.keywordNotLike },
        { first: TokenType.keywordIs, second: TokenType.keywordNot, merged: TokenType.isNot },
        { first: TokenType.isNot, second: TokenType.keywordNull, merged: TokenType.isNotNull },
        { first: TokenType.keywordIs, second: TokenType.keywordNull, merged: TokenType.isNull },
    ]

    /**
     * @param isImport true if a MySQL dump is imported. Then each string constant may contain line breaks. Otherwise it's only accepted if the
     * closing quote is really the end of the constant, because a missing quote mustn't have an effect on all following lines.
     */
    constructor(private isImport: boolean = false) {
        this.correspondingBracket[TokenType.leftBracket] = TokenType.rightBracket;
        this.correspondingBracket[TokenType.leftCurlyBracket] = TokenType.rightCurlyBracket;
        this.correspondingBracket[TokenType.leftSquareBracket] = TokenType.rightSquareBracket;
        this.correspondingBracket[TokenType.rightBracket] = TokenType.leftBracket;
        this.correspondingBracket[TokenType.rightCurlyBracket] = TokenType.leftCurlyBracket;
        this.correspondingBracket[TokenType.rightSquareBracket] = TokenType.leftSquareBracket;
    }

    lex(input: string): { tokens: TokenList, errors: Error[], bracketError: string } {

        this.input = input;
        this.tokenList = [];
        this.errorList = [];
        this.bracketError = null;
        this.bracketStack = [];
        this.pos = 0;
        this.line = 1;
        this.column = 1;
        this.nonSpaceLastTokenType = null;
        this.nonSpaceLastToken = null;

        this.currentChar = input.charAt(0);
        this.nextChar = input.charAt(1);

        while (!this.isAtEnd()) {
            this.mainState();
        }

        if (this.bracketStack.length > 0) {
            let bracketOpen = this.bracketStack.pop();
            let bracketClosed = this.correspondingBracket[bracketOpen];

            this.setBracketError(TokenTypeReadable[bracketOpen] + " " + TokenTypeReadable[bracketClosed]);
        }

        return {
            tokens: this.tokenList,
            errors: this.errorList,
            bracketError: this.bracketError
        };

    }

    checkClosingBracket(tt: TokenType) {
        if (this.bracketStack.length == 0) {
            let bracketOpen = this.correspondingBracket[tt];
            this.setBracketError(TokenTypeReadable[bracketOpen] + " " + TokenTypeReadable[tt]);
            return;
        }
        let openBracket = this.bracketStack.pop();
        let correspondingBracket = this.correspondingBracket[openBracket];
        if (tt != correspondingBracket) {
            this.setBracketError(TokenTypeReadable[openBracket] + " " + TokenTypeReadable[correspondingBracket]);
        }
    }

    setBracketError(error: string) {
        if (this.bracketError == null) this.bracketError = error;
    }

    private isAtEnd(): boolean {
        return this.pos >= this.input.length;
    }

    next(count: number = 1) {
        this.pos += count;
        this.currentChar = this.input.charAt(this.pos);
        this.nextChar = this.input.charAt(this.pos + 1);
        this.column += count; // column of current char
    }

    private getStart(): TokenStart {
        return { pos: this.pos, line: this.line, column: this.column };
    }

    /** Pushes a token which consists of the next characters. */
    private lexSpecialChars(tt: TokenType, text: string) {
        let start = this.getStart();
        this.next(text.length);
        this.pushToken(tt, text, start);
    }

    mainState() {

        let char = this.currentChar;

        let specialCharToken = specialCharList[char];

        if (specialCharToken == null) {
            if (this.isDigit(char, 10)) {
                this.lexNumber();
            } else {
                this.lexIdentifierOrKeyword();
            }
            return;
        }

        switch (specialCharToken) {
            case TokenType.exclamationMark:
                if (this.nextChar == "=") {
                    this.lexSpecialChars(TokenType.notEqual, '!=');
                    return;
                }
                break;
            case TokenType.leftSquareBracket:
                if (this.nextChar == "]") {
                    this.lexSpecialChars(TokenType.leftRightSquareBracket, "[]");
                    return;
                }
                this.bracketStack.push(specialCharToken);
                break;
            case TokenType.division:
                if (this.nextChar == '*') {
                    this.lexMultilineComment();
                    return;
                }
                break;
            case TokenType.pipe:
                if (this.nextChar == "|") {
                    this.lexSpecialChars(TokenType.concatenation, '||');
                    return;
                }
                break;
            case TokenType.lower:
                if (this.nextChar == ">") {
                    this.lexSpecialChars(TokenType.notEqual, '<>');
                    return;
                }
                if (this.nextChar == "=") {
                    this.lexSpecialChars(TokenType.lowerOrEqual, '<=');
                    return;
                }
                break;
            case TokenType.greater:
                if (this.nextChar == "=") {
                    this.lexSpecialChars(TokenType.greaterOrEqual, '>=');
                    return;
                }
                break;
            case TokenType.equal:
                if (this.nextChar == "=") {
                    this.pushError(LexerMessages.DoubleEqual(), 2);
                    this.lexSpecialChars(TokenType.equal, '==');
                    return;
                }
                break;
            case TokenType.leftBracket:
            case TokenType.leftCurlyBracket:
                this.bracketStack.push(specialCharToken);
                break;
            case TokenType.rightSquareBracket:
            case TokenType.rightBracket:
            case TokenType.rightCurlyBracket:
                this.checkClosingBracket(specialCharToken);
                break;
            case TokenType.minus:
                if (this.nextChar == '-') {
                    this.lexEndofLineComment("--");
                    return;
                }
                break;
            case TokenType.dot:
                if (this.isDigit(this.nextChar, 10) && this.nonSpaceLastTokenType != TokenType.identifier) {
                    this.lexNumber();   // .5
                    return;
                }
                break;
            case TokenType.hash:
                this.lexEndofLineComment('#');
                return;
            case TokenType.singleQuote:
                this.lexStringConstant("'");
                return;
            case TokenType.doubleQuote:
                this.lexStringConstant('"');
                return;
            case TokenType.newline:
                this.lexNewline();
                return;
            case TokenType.space:
            case TokenType.tab:
                this.lexSpace();
                return;
            case TokenType.linefeed:
                this.next();
                return;
            case TokenType.at:
                this.lexAnnotation();
                return;
            case TokenType.identifierQuote:
                this.lexQuotedIdentifier();
                return;
        }

        this.lexSpecialChars(specialCharToken, char);

    }

    private lexNewline() {
        let start = this.getStart();
        this.next();
        this.pushToken(TokenType.newline, '\n', start);
        this.line++;
        this.column = 1;
    }

    lexQuotedIdentifier() {
        let start = this.getStart();

        let s: string = "";
        this.next();
        while (!this.isAtEnd()) {
            if (this.currentChar == '`') {
                if (this.nextChar != '`') break;
                this.next();    // doubled backtick inside of the identifier
            }
            this.appendLineIfNewline();
            s += this.currentChar;
            this.next();
        }

        if (this.isAtEnd()) {
            this.pushError(LexerMessages.EndOfFileInsideIdentifier(), s.length + 1, "error", start.line, start.column);
        } else {
            this.next(); // skip `
            this.pushToken(TokenType.identifier, s, start).isQuotedIdentifier = true;
        }
    }

    /** Call this method before skipping a character which may be a line break inside of a token. */
    private appendLineIfNewline() {
        if (this.currentChar == "\n") {
            this.line++;
            this.column = 0;
        }
    }

    /** Pushes the token which begins at start and ends in front of the current character. */
    pushToken(tt: TokenType, value: string | number | boolean, start: TokenStart): Token {
        for (let tripel of this.tokenTypesToMerge) {
            if (tt == tripel.second && this.nonSpaceLastTokenType == tripel.first) {
                let t = this.nonSpaceLastToken;
                let mergedStart: TokenStart = { pos: t.position.offset, line: t.position.line, column: t.position.column };
                t.tt = tripel.merged;
                t.position = this.getTokenPosition(mergedStart);
                t.raw = this.input.substring(mergedStart.pos, this.pos);
                t.value = t.value + " " + value;

                this.nonSpaceLastTokenType = tripel.merged;
                return t;
            }
        }

        let t: Token = {
            tt: tt,
            value: value,
            position: this.getTokenPosition(start),
            raw: this.input.substring(start.pos, this.pos)
        }

        if (this.spaceTokens.indexOf(tt) < 0 && tt != TokenType.comment) {
            this.nonSpaceLastTokenType = tt;
            this.nonSpaceLastToken = t;
        }

        this.tokenList.push(t);
        return t;
    }

    private getTokenPosition(start: TokenStart): TextPosition {
        let position: TextPosition = {
            line: start.line, column: start.column, length: this.pos - start.pos,
            offset: start.pos, endOffset: this.pos
        };
        if (start.line != this.line) {
            position.length = this.input.indexOf("\n", start.pos) - start.pos;
            position.endLine = this.line;
            position.endColumn = this.column;
        }
        return position;
    }

    pushError(text: string, length: number, errorLevel: ErrorLevel = "error", line: number = this.line, column: number = this.column) {
        this.errorList.push({
            text: text,
            position: {
                line: line,
                column: column,
                length: length
            },
            level: errorLevel
        });
    }

    isDigit(a: string, base: number) {
        var charCode = a.charCodeAt(0);

        if (a == "") return false;   // end of the source text

        if (base == 10) return (charCode >= 48 && charCode <= 57); // 0 - 9
        if (base == 2) return (charCode >= 48 && charCode <= 49); // 0, 1
        if (base == 8) return (charCode >= 48 && charCode <= 55); // 0 - 7
        if (base == 16) return (charCode >= 48 && charCode <= 57) || (charCode >= 97 && charCode <= 102) ||
            (charCode >= 65 && charCode <= 70); // 0 - 9 || a - f || A - F
    }

    lexSpace() {
        let start = this.getStart();
        while ([TokenType.space, TokenType.tab].indexOf(specialCharList[this.currentChar]) >= 0) {
            this.next();
        }

        let token = this.pushToken(TokenType.space, this.input.substring(start.pos, this.pos), start);
        let text = token.raw.replace(/[^ \t]/g, " ");
        if (text != token.raw) token.sqliteText = text;
    }

    /**
     * As in MySQL a backslash begins an escape sequence.
     */
    lexStringConstant(beginChar: string) {
        let start = this.getStart();
        let text = "";
        let containsBackslash = false;
        let lineBreaksAllowed = this.isImport;

        this.next();

        while (true) {
            let char = this.currentChar;

            if (this.isAtEnd() || char == "\n" && !lineBreaksAllowed && !this.isEndOfMultilineStringPlausible(start.pos, beginChar)) {
                let message = LexerMessages.EndOfLineInsideString();
                if (this.input.substring(start.pos, this.pos).indexOf("\\" + beginChar) >= 0) message += " " + LexerMessages.BackslashHint(beginChar);
                this.pushError(message, start.line == this.line ? this.pos - start.pos : 1, "error", start.line, start.column);
                break;
            }

            if (char == "\n") {
                lineBreaksAllowed = true;
                this.appendLineIfNewline();
            } else if (char == "\\" && this.pos + 1 < this.input.length) {
                containsBackslash = true;
                let escapeChar = EscapeSequenceList[this.nextChar];
                let unicodeEscape = this.nextChar == "u" ? this.input.substring(this.pos + 2, this.pos + 6) : "";   // OpenOffice

                if (typeof escapeChar == "string") {
                    text += escapeChar;
                    this.next(2);
                } else if (this.nextChar == "%" || this.nextChar == "_") {  // is resolved by the operator like
                    text += char + this.nextChar;
                    this.next(2);
                } else if (/^[0-9a-f]{4}$/i.test(unicodeEscape)) {
                    text += String.fromCharCode(parseInt(unicodeEscape, 16));
                    this.next(6);
                } else {
                    this.pushError(LexerMessages.UnknownEscapeSequence(this.nextChar), 2, "warning");
                    this.next();    // MySQL ignores the backslash
                }
                continue;
            } else if (char == beginChar) {
                this.next();
                if (this.currentChar != beginChar) break;
                // doubled quote inside the constant stands for one quote, which is appended below
            }

            text += char;
            this.next();
        }

        if (beginChar == "'") {
            let token = this.pushToken(TokenType.stringConstant, text, start);
            if (containsBackslash) token.sqliteText = stringToLiteral(text);
        } else {
            let token = this.pushToken(TokenType.identifier, text, start);
            token.isDoubleQuotedIdentifier = true;
            token.isQuotedIdentifier = true;
            if (containsBackslash) token.sqliteText = quoteIdentifier(text);
        }
    }

    /**
     * There's a line break inside of a string constant. Either the closing quote is missing or the constant consists of
     * several lines. In the first case the next quote is the beginning of another constant.
     */
    private isEndOfMultilineStringPlausible(from: number, quote: string): boolean {
        let to = this.pos;
        while (to < this.input.length) {
            let char = this.input.charAt(to);
            if (char == "\\") {
                to++;
            } else if (char == quote) {
                if (this.input.charAt(to + 1) != quote) break;
                to++;
            }
            to++;
        }
        if (to >= this.input.length || /;[ \t\r]*\n/.test(this.input.substring(from, to))) return false;

        let textAfterwards = this.input.substring(to + 1, to + 200);
        return /^\s*($|[,;)|=<>+\-*\/#]|(and|or|as|from|where|then|when|else|end|like|escape|in|not|is|between|group|order|limit|union|on|asc|desc)\b)/i.test(textAfterwards);
    }

    lexMultilineComment() {
        let start = this.getStart();
        let lastCharWasNewline: boolean = false;

        let text = "/*";
        this.next(2);

        while (true) {
            let char = this.currentChar;
            if (this.isAtEnd()) {
                this.pushError(LexerMessages.EndOfFileInsideComment(), 1);
                break;
            }
            if (char == "*" && this.nextChar == "/") {
                this.next(2);
                text += "*/";
                break;
            }
            if (char == "\n") {
                this.appendLineIfNewline();
                lastCharWasNewline = true;
                text += char;
            } else if (!(lastCharWasNewline && char == " ")) {
                text += char;
                lastCharWasNewline = false;
            }

            this.next();
        }

        this.pushToken(TokenType.comment, text, start);

    }

    lexEndofLineComment(commentStart: string) {
        let start = this.getStart();

        while (!this.isAtEnd() && this.currentChar != "\n") this.next();

        let token = this.pushToken(TokenType.comment, this.input.substring(start.pos, this.pos), start);
        if (commentStart == "#") token.sqliteText = "--" + token.raw.substring(1);
    }

    lexNumber() {
        let start = this.getStart();
        let rest = (length: number = 1000) => this.input.substring(this.pos, this.pos + length);

        // hexadecimal numbers; MySQL dumps contain binary data in this form
        let hexMatch = rest(3).match(/^0x[0-9a-f]/i);
        if (hexMatch != null) {
            this.next(2);
            while (this.isDigit(this.currentChar, 16)) this.next();
            this.skipInvalidEndOfNumber(start);

            let digits = this.input.substring(start.pos + 2, this.pos);
            let isBlob = digits.length > 16 || this.isImport && digits.length % 2 == 0;
            if (!isBlob) {
                this.pushToken(TokenType.integerConstant, Number.parseInt(digits, 16), start);
            } else {
                let token = this.pushToken(TokenType.blobConstant, "0x" + digits, start);
                token.sqliteText = "x'" + (digits.length % 2 == 0 ? "" : "0") + digits + "'";
            }
            return;
        }

        let tt = TokenType.integerConstant;

        while (this.isDigit(this.currentChar, 10)) this.next();

        if (this.currentChar == ".") {
            tt = TokenType.floatingPointConstant;
            this.next();
            while (this.isDigit(this.currentChar, 10)) this.next();
        }

        let exponent = rest(10).match(/^e[+-]?\d/i);
        if (exponent != null) {
            tt = TokenType.floatingPointConstant;
            this.next(exponent[0].length);
            while (this.isDigit(this.currentChar, 10)) this.next();
        }

        this.skipInvalidEndOfNumber(start);

        this.pushToken(tt, Number.parseFloat(this.input.substring(start.pos, this.pos)), start);
    }

    /** e.g. 5d, 0b101 or 12abc */
    private skipInvalidEndOfNumber(start: TokenStart) {
        let valid = true;
        while (/[\p{L}\p{N}_$]/u.test(this.currentChar)) {
            valid = false;
            this.next();
        }
        if (!valid) {
            this.pushError(LexerMessages.InvalidNumber(this.input.substring(start.pos, this.pos)), this.pos - start.pos, "error", start.line, start.column);
        }
    }

    /** x'41' (standard) or b'101' (MySQL) */
    private lexPrefixedConstant() {
        let start = this.getStart();
        let isHex = this.currentChar.toLowerCase() == "x";
        this.next(2);
        while (!this.isAtEnd() && this.currentChar != "'" && this.currentChar != "\n") this.next();
        let digits = this.input.substring(start.pos + 2, this.pos);

        if (this.currentChar != "'" || !(isHex ? /^([0-9a-f]{2})*$/i : /^[01]*$/).test(digits)) {
            if (this.currentChar == "'") this.next();
            this.pushError(LexerMessages.InvalidNumber(this.input.substring(start.pos, this.pos)), this.pos - start.pos, "error", start.line, start.column);
        } else {
            this.next();
        }

        if (isHex) {
            this.pushToken(TokenType.blobConstant, this.input.substring(start.pos, this.pos), start);
        } else {
            let value = /^[01]+$/.test(digits) ? BigInt("0b" + digits) : BigInt(0);
            this.pushToken(TokenType.integerConstant, Number(value), start).sqliteText = value.toString();
        }
    }

    /** variables of MySQL, e.g. @a or @@sql_mode */
    lexAnnotation() {
        let start = this.getStart();
        while (this.currentChar == "@") this.next();
        while (/[\p{L}\p{N}_$.]/u.test(this.currentChar)) this.next();
        this.pushToken(TokenType.at, this.input.substring(start.pos, this.pos), start);
    }

    lexIdentifierOrKeyword() {
        if (this.nextChar == "'" && /[xb]/i.test(this.currentChar)) {
            this.lexPrefixedConstant();
            return;
        }

        let start = this.getStart();

        while (!this.isAtEnd() && specialCharList[this.currentChar] == null) {
            this.next();
        }

        let text = this.input.substring(start.pos, this.pos);

        let tt = keywordList[text.toLowerCase()];

        // "Alter" is the german word for "age" and therefore often used as column identifier. It is only a keyword if
        // "table" follows. The parser recognizes the second "alter" in "alter table t alter column c ..." by its position.
        if (tt == TokenType.keywordAlter && !this.isFollowedByTable(this.pos)) {
            tt = null;
        }

        if (typeof tt != "number") tt = TokenType.identifier;

        switch (tt) {
            case TokenType.true:
                this.pushToken(TokenType.booleanConstant, true, start);
                break;
            case TokenType.false:
                this.pushToken(TokenType.booleanConstant, false, start);
                break;
            default:
                this.pushToken(tt, text, start);
                break;
        }

    }

    /**
     * Returns true if the next word after pos (skipping whitespace and comments) is "table"
     */
    isFollowedByTable(pos: number): boolean {
        let regEx = /(?:\s|\/\*[^]*?\*\/|--[^\n]*\n)+table(?![\w$äöüßÄÖÜ])/iy;
        regEx.lastIndex = pos;
        return regEx.test(this.input);
    }

}

export function errorListToString(errorList: Error[]): string {
    let s = "";

    for (let error of errorList) {

        s += LexerMessages.LineShort() + " " + error.position.line + ", " + LexerMessages.ColumnShort() + " " + error.position.column + ": ";
        s += error.text + "<br>";

    }

    return s;
}