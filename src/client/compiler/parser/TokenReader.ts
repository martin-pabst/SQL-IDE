import { Error, ErrorLevel } from "../lexer/Lexer.js";
import { LexerMessages } from "../lexer/LexerMessages.js";
import { keywordList, TextPosition, Token, TokenList, TokenType, TokenTypeReadable } from "../lexer/Token.js";
import { NameWithPosition } from "./AST.js";
import { CompletionHint, Module } from "./Module.js";
import { ParserMessages } from "./ParserMessages.js";

/** Access to the tokens, error messages and completion hints. Base class of QueryParser and Parser. */
export class TokenReader {

    module: Module;

    pos: number;
    tokenList: TokenList;

    errorList: Error[];

    lookahead = 4;
    ct: Token[];
    lastToken: Token;
    cct: Token;
    tt: TokenType;
    position: TextPosition;
    lastComment: Token;

    endToken: Token;

    protected initialize(m: Module) {
        this.module = m;
        this.tokenList = m.tokenList;
        this.errorList = [];
        this.lastToken = null;
        this.lastComment = null;

        let end = this.getEndOfPosition(this.tokenList[this.tokenList.length - 1]?.position ?? { line: 1, column: 1, length: 0 });
        let endOffset = this.tokenList[this.tokenList.length - 1]?.position.endOffset ?? 0;
        this.endToken = {
            position: { line: end.line, column: end.column, length: 1, offset: endOffset, endOffset: endOffset },
            tt: TokenType.endofSourcecode,
            value: LexerMessages.EndOfProgram(),
            raw: ""
        };

        this.pos = -1;
        this.ct = [];
        for (let i = 0; i < this.lookahead; i++) this.ct.push(this.readToken());
        this.storeCurrentToken();
    }

    private readToken(): Token {
        while (true) {
            this.pos++;
            if (this.pos >= this.tokenList.length) return this.endToken;

            let token = this.tokenList[this.pos];
            switch (token.tt) {
                case TokenType.comment:
                    this.lastComment = token;
                    break;
                case TokenType.newline:
                case TokenType.space:
                    break;
                default:
                    token.commentBefore = this.lastComment;
                    this.lastComment = null;
                    return token;
            }
        }
    }

    private storeCurrentToken() {
        this.cct = this.ct[0];
        this.tt = this.cct.tt;
        this.position = this.cct.position;
    }

    nextToken() {
        this.lastToken = this.cct;
        this.ct.shift();
        this.ct.push(this.readToken());
        this.storeCurrentToken();
    }

    // Errors

    pushError(text: string, errorLevel: ErrorLevel = "error", position?: TextPosition) {
        if (position == null) position = Object.assign({}, this.position);

        // Don't report several syntax errors at the same token.
        let lastError = this.errorList[this.errorList.length - 1];
        if (errorLevel == "error" && lastError?.level == "error" && lastError.position.line == position.line && lastError.position.column == position.column) return;

        this.errorList.push({
            text: text,
            position: position,
            level: errorLevel
        });
    }

    getErrorCount(): number {
        return this.errorList.filter(error => error.level == "error").length;
    }

    /** Text of the current token for error messages */
    getFoundText(): string {
        return this.isEnd() ? LexerMessages.EndOfProgram() : this.cct.raw;
    }

    // Tests of the current token

    isEnd(): boolean {
        return this.cct == this.endToken;
    }

    skip(tt: TokenType | TokenType[]) {
        this.comesToken(tt, true);
    }

    comesToken(token: TokenType | TokenType[], skip: boolean = false): boolean {
        let found = Array.isArray(token) ? token.indexOf(this.tt) >= 0 : this.tt == token;
        if (found && skip) this.nextToken();
        return found;
    }

    isWord(token: Token, ...words: string[]): boolean {
        return token.tt == TokenType.identifier && !token.isQuotedIdentifier && words.includes(("" + token.value).toLowerCase());
    }

    /**
     * Many words (alter, type, key, first, end, right, ...) are no keywords because they are often used as identifiers.
     * This method returns true if the current token is one of the given words (without quotes).
     */
    comesWord(...words: string[]): boolean {
        return this.isWord(this.cct, ...words);
    }

    skipWord(...words: string[]): boolean {
        let found = this.comesWord(...words);
        if (found) this.nextToken();
        return found;
    }

    expectWord(word: string): boolean {
        if (this.skipWord(word)) return true;
        this.pushError(ParserMessages.TokenExpected(word, this.getFoundText()));
        return false;
    }

    isReservedWord(token: Token = this.cct): boolean {
        return token.tt != TokenType.identifier && keywordList[token.raw.toLowerCase()] != null;
    }

    expect(tt: TokenType | TokenType[], skip: boolean = true): boolean {
        if (!this.comesToken(tt)) {
            let position = this.position;
            if (this.lastToken != null && this.lastToken.position.line < position.line) {
                // the missing token belongs to the end of the last line
                position = { ...this.getEndOfPosition(this.lastToken.position), length: 1 };
            }

            if (Array.isArray(tt)) {
                this.pushError(ParserMessages.OneOfTokensExpected(tt.map(token => TokenTypeReadable[token]).join(", "), this.getFoundText()), "error", position);
            } else if (tt == TokenType.identifier && this.isReservedWord() && position == this.position) {
                this.pushError(ParserMessages.ReservedWord(this.cct.raw));
            } else {
                this.pushError(ParserMessages.TokenExpected(TokenTypeReadable[tt], this.getFoundText()), "error", position);
            }
            return false;
        }

        if (skip) this.nextToken();

        return true;
    }

    /**
     * Parses the next token if it is an identifier. Otherwise pushes the given error.
     */
    parseName(errorIfMissing: (found: string) => string): NameWithPosition | null {
        if (!this.comesToken(TokenType.identifier)) {
            this.pushError(this.isReservedWord() ? ParserMessages.ReservedWord(this.cct.raw) : errorIfMissing(this.getFoundText()));
            return null;
        }
        let name = { name: <string>this.cct.value, position: this.getCurrentPosition() };
        this.nextToken();
        return name;
    }

    // Positions and completion hints

    getEndOfPosition(p: TextPosition): TextPosition {
        return {
            line: p.endLine ?? p.line,
            column: p.endColumn ?? p.column + p.length,
            length: 0
        }
    }

    getCurrentPosition(): TextPosition {
        return Object.assign({}, this.position);
    }

    getCurrentPositionPlus(deltaColumns: number): TextPosition {

        if (this.tt == TokenType.endofSourcecode) {
            return {
                line: this.endToken.position.line,
                column: 100,
                length: 1
            }
        }

        // get Token in which new position falls:
        let tpos = 0;
        let deltaInsideToken = deltaColumns;
        let length = 0;
        while (tpos < this.lookahead - 1 && (length = this.ct[tpos].position.length) < deltaInsideToken) {
            deltaInsideToken -= length;
            tpos++;
        }
        let tokenPos = this.ct[tpos].position;

        return {
            line: tokenPos.line,
            column: tokenPos.column + deltaInsideToken,
            length: 1
        };
    }

    getEndOfCurrentToken(): TextPosition {
        return this.getEndOfPosition(this.position);
    }

    addCompletionHintHere(hintColumns: boolean | string, hintTables: boolean, hints: string[], additionalColumns: number = 0, praefix: string = "", suffix: string = ""): CompletionHint {
        let pos1 = this.getCurrentPosition();
        pos1.column += 1 + additionalColumns
        return this.module.addCompletionHint(this.getEndOfPosition(this.lastToken.position), pos1, hintColumns, hintTables, hints, null, praefix, suffix);
    }

}
