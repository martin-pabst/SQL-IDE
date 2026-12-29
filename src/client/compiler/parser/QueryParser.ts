import { TextPosition, TokenType } from "../lexer/Token.js";
import { BinaryOpNode, CaseNode, ColumnNode, CommonTableNode, ConstantNode, CreateTableColumnNode, IdentifierNode, JoinKind, JoinNode, LimitNode, ListNode, MethodcallNode, NameWithPosition, OrderByNode, SelectNode, SetOperator, TableNode, TableOrSubqueryNode, TermNode, WindowDefinitionNode } from "./AST.js";
import { ParserMessages } from "./ParserMessages.js";
import { stringToLiteral } from "./SQLQuoting.js";
import { InsertionOrder, StatementEdits } from "./StatementTranslator.js";
import { TokenReader } from "./TokenReader.js";

/** MySQL functions which have another name in SQLite */
const renamedFunctions: { [name: string]: string } = {
    "ucase": "upper", "lcase": "lower", "char_length": "length", "character_length": "length", "greatest": "max", "least": "min"
};

/** Functions which return the current time. The value is the name of SQLite's function. */
const currentTimeFunctions: { [name: string]: "date" | "time" | "datetime" } = {
    "current_date": "date", "curdate": "date",
    "current_time": "time", "curtime": "time", "localtime": "time",
    "current_timestamp": "datetime", "now": "datetime", "localtimestamp": "datetime", "sysdate": "datetime"
};

/** These functions use the current time if they are called without parameter or with 'now'. */
const functionsWithTime = ["date", "time", "datetime", "julianday", "unixepoch", "strftime", "timediff", "datediff",
    "year", "month", "day", "hour", "minute", "second", "weekday", "dayofweek"];

function twoDigits(n: number): string {
    return ("" + n).padStart(2, "0");
}

function getCurrentTime(kind: "date" | "time" | "datetime"): string {
    let now = new Date();
    let date = `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
    let time = `${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}:${twoDigits(now.getSeconds())}`;
    return `'${kind == "date" ? date : kind == "time" ? time : date + " " + time}'`;
}

/** Parser for select statements and terms */
export abstract class QueryParser extends TokenReader {

    edits: StatementEdits;

    /**
     * Statements which modify the database are executed again each time the database is loaded, so they must have the same
     * result each time.
     */
    protected modifiesData: boolean = false;

    protected abstract parseDataType(node: CreateTableColumnNode): boolean;
    protected abstract makeColumnDefinitionNode(identifier: string, position: TextPosition): CreateTableColumnNode;

    // select

    /** Does a select statement begin at the current token? */
    comesQuery(): boolean {
        if (this.tt == TokenType.keywordSelect || this.tt == TokenType.keywordValues && this.ct[1].tt == TokenType.leftBracket) return true;
        return this.comesWith() || this.comesQueryInBrackets();
    }

    private comesWith(): boolean {
        return this.comesWord("with") && this.ct[1].tt == TokenType.identifier
            && (this.isWord(this.ct[1], "recursive") || [TokenType.keywordAs, TokenType.leftBracket].includes(this.ct[2].tt));
    }

    protected comesQueryInBrackets(): boolean {
        let i = 0;
        while (i < this.lookahead - 1 && this.ct[i].tt == TokenType.leftBracket) i++;
        return i > 0 && this.ct[i].tt == TokenType.keywordSelect;
    }

    /** Parses a select statement including union, intersect, except, order by and limit. */
    parseSelect(): SelectNode | null {
        let commonTables = this.comesWith() ? this.parseCommonTables() : undefined;

        let queries: SelectNode[] = [];
        let operators: SetOperator[] = [];

        while (true) {
            if (!this.comesQuery()) {
                this.pushError(ParserMessages.SelectExpected(this.getFoundText()));
                break;
            }
            let query = this.parseSimpleSelect();
            if (query == null) break;
            queries.push(query);

            let orderPosition = this.getCurrentPosition();
            this.parseOrderByAndLimit(query);
            query.symbolTableEndPosition = this.getCurrentPosition();
            query.endPosition = this.getCurrentPosition();
            query.endPosition.column += 3;

            let operator = this.parseSetOperator();
            if (operator == null) break;
            if (query.orderByNode != null || query.limitNode != null) {
                this.pushError(ParserMessages.OrderByBeforeUnion(operator), "error", orderPosition);
            }
            operators.push(operator);
        }

        if (queries.length == 0) return null;

        this.bindIntersect(queries, operators);

        for (let i = 0; i < queries.length - 1; i++) {
            queries[i].union = queries[i + 1];
            queries[i].setOperator = operators[i];
        }
        queries[0].commonTables = commonTables;
        return queries[0];
    }

    /**
     * In standard SQL intersect binds stronger than union and except, in SQLite all operators have the same precedence.
     * a union b intersect c -> a union select * from (b intersect c)
     */
    private bindIntersect(queries: SelectNode[], operators: SetOperator[]) {
        for (let i = 1; i < operators.length; i++) {
            if (operators[i] != "intersect" || operators[i - 1] == "intersect") continue;
            let end = i;
            while (operators[end + 1] == "intersect") end++;

            let chain = queries.slice(i, end + 2);
            for (let j = 0; j < chain.length - 1; j++) {
                chain[j].union = chain[j + 1];
                chain[j].setOperator = "intersect";
            }

            let last = chain[chain.length - 1];
            let wrapped = this.wrapQuery(chain[0], chain[0].position);
            wrapped.orderByNode = last.orderByNode;
            wrapped.limitNode = last.limitNode;
            last.orderByNode = undefined;
            last.limitNode = undefined;

            this.edits.insertBefore(chain[0].position, "select * from (");
            this.edits.insertBefore(wrapped.orderByNode?.[0].orderPosition ?? wrapped.limitNode?.position ?? last.symbolTableEndPosition, ") ", InsertionOrder.afterQuery);

            queries.splice(i, chain.length, wrapped);
            operators.splice(i, end + 1 - i);
        }
    }

    /** select * from (query) */
    private wrapQuery(query: SelectNode, position: TextPosition): SelectNode {
        return {
            ...this.makeSelectNode(position),
            endPosition: query.endPosition,
            symbolTableEndPosition: query.symbolTableEndPosition,
            columnList: [{ type: TokenType.allColumns, position: query.position, term: null }],
            fromNode: { type: TokenType.subquery, position: query.position, query: query, alias: null }
        };
    }

    private makeSelectNode(position: TextPosition): SelectNode {
        return {
            type: TokenType.keywordSelect,
            position: position,
            endPosition: this.getCurrentPosition(),
            symbolTableEndPosition: this.getCurrentPosition(),
            symbolTable: null,
            columnList: [],
            fromNode: null,
            whereNode: null,
            parentStatement: null
        };
    }

    private parseCommonTables(): CommonTableNode[] {
        this.nextToken();   // skip "with"
        let isRecursive = this.isWord(this.ct[0], "recursive") && this.ct[1].tt == TokenType.identifier;
        if (isRecursive) this.nextToken();

        let commonTables: CommonTableNode[] = [];
        do {
            let name = this.parseName(ParserMessages.TableIdentifierExpected);
            if (name == null) break;
            let columns: NameWithPosition[] = [];
            if (this.comesToken(TokenType.leftBracket)) columns = this.parseColumnNames() ?? [];
            if (!this.expect(TokenType.keywordAs) || !this.expect(TokenType.leftBracket)) break;
            let query = this.parseSelect();
            this.expect(TokenType.rightBracket);
            if (query == null) break;
            commonTables.push({ name: name.name, position: name.position, columns: columns, query: query, isRecursive: isRecursive });
        } while (this.comesToken(TokenType.comma, true));
        return commonTables;
    }

    /** (a, b, c) */
    protected parseColumnNames(): NameWithPosition[] | null {
        if (!this.expect(TokenType.leftBracket)) return null;
        let columns: NameWithPosition[] = [];
        do {
            let column = this.parseName(ParserMessages.ColumnIdentifierExpected);
            if (column == null) return null;
            columns.push(column);
        } while (this.comesToken(TokenType.comma, true));
        return this.expect(TokenType.rightBracket) ? columns : null;
    }

    private parseSetOperator(): SetOperator | null {
        let position = this.getCurrentPosition();
        let operatorName = this.cct.raw.toLowerCase();
        switch (this.tt) {
            case TokenType.keywordUnion:
                this.nextToken();
                if (this.comesToken(TokenType.keywordAll, true)) return "union all";
                if (this.comesToken(TokenType.keywordDistinct)) {       // the default, but unknown to SQLite
                    this.edits.replace(this.position, this.position, "");
                    this.nextToken();
                }
                return "union";
            case TokenType.keywordIntersect:
            case TokenType.keywordExcept:
                this.nextToken();
                if (this.comesToken(TokenType.keywordAll)) {
                    this.pushError(ParserMessages.SetOperatorAllNotSupported(operatorName), "error", position);
                    this.nextToken();
                }
                if (this.comesToken(TokenType.keywordDistinct)) {
                    this.edits.replace(this.position, this.position, "");
                    this.nextToken();
                }
                return <SetOperator>operatorName;
            default:
                return null;
        }
    }

    /** select ... from ... where ... group by ... having ..., (select ...) or values (...), (...) */
    private parseSimpleSelect(): SelectNode | null {
        let startPosition = this.getCurrentPosition();

        if (this.comesToken(TokenType.leftBracket)) {
            // SQLite doesn't allow brackets here
            this.edits.replace(this.position, this.position, "select * from (");
            this.nextToken();
            let query = this.parseSelect();
            this.expect(TokenType.rightBracket);
            return query == null ? null : this.wrapQuery(query, startPosition);
        }

        let node = this.makeSelectNode(startPosition);

        if (this.comesToken(TokenType.keywordValues, true)) {
            node.values = [];
            do {
                let row = this.parseRow();
                if (row == null) break;
                node.values.push(row);
            } while (this.comesToken(TokenType.comma, true));
            return node;
        }

        this.nextToken(); // skip "select"

        let columnListStart: TextPosition = this.getEndOfPosition(startPosition);
        columnListStart.length = 1;

        this.skip([TokenType.keywordDistinct, TokenType.keywordAll]);

        node.columnList = this.parseColumnList();

        let columnListKeywordArray = ["distinct", "as", "*", "from"];
        if (node.columnList.findIndex(c => c.type == TokenType.allColumns) >= 0) {
            columnListKeywordArray = ["from"];
        }

        this.module.addCompletionHint(columnListStart, this.getCurrentPositionPlus(2), true, true, columnListKeywordArray)

        let hasFrom = this.comesToken(TokenType.keywordFrom, true);
        let fromListKeywordArray = ["where", "join", "left", "right", "inner", "outer", "natural", "on", "as", ", "];
        let dontHint: string[] = [];
        let hintEndPosition: TextPosition;

        if (hasFrom) {
            node.fromStartPosition = this.getEndOfPosition(this.lastToken.position);
            node.fromNode = this.parseTableOrSubQuery(dontHint);

            hintEndPosition = this.comesToken(TokenType.semicolon) ? this.getCurrentPosition() : this.getCurrentPositionPlus(2);
            node.fromEndPosition = this.getCurrentPosition();
        } else {
            node.symbolTableEndPosition = this.getCurrentPosition();
        }

        let whereKeywordArray = ["like", "union"];
        if (this.comesToken(TokenType.keywordWhere)) {
            let whereStart = this.getCurrentPosition();
            this.nextToken();
            node.whereNode = this.parseTerm();
            this.module.addCompletionHint(whereStart, this.getCurrentPositionPlus(4), true, true, whereKeywordArray)
        } else {
            fromListKeywordArray.push("where");
        }

        let groupKeywordArray = [];
        if (this.comesToken(TokenType.keywordGroup)) {
            let position = this.getCurrentPosition();
            this.nextToken();
            this.expect(TokenType.keywordBy);
            node.groupByNode = { type: TokenType.keywordGroup, position: position, columnList: this.parseTermList() };
            this.module.addCompletionHint(position, this.getCurrentPosition(), true, true, groupKeywordArray);
        } else {
            whereKeywordArray.push("group by");
        }

        if (this.comesToken(TokenType.keywordHaving)) {
            let havingStart = this.getCurrentPosition();
            this.nextToken();
            node.havingNode = this.parseTerm();
            this.module.addCompletionHint(havingStart, this.getCurrentPositionPlus(4), true, true, groupKeywordArray);
        }

        if (this.comesWindowClause()) {
            this.nextToken();
            node.windows = [];
            do {
                let name = this.parseName(ParserMessages.IdentifierExpected);
                if (name == null || !this.expect(TokenType.keywordAs)) break;
                let window = this.parseWindowDefinition();
                window.name = name.name;
                node.windows.push(window);
            } while (this.comesToken(TokenType.comma, true));
        }

        if (this.tt != TokenType.keywordOrder) {
            whereKeywordArray.push("order by");
            groupKeywordArray.push("order by");
        }

        if (hasFrom) {
            if (this.tt != TokenType.keywordUnion && node.fromNode != null) fromListKeywordArray.push("union");
            this.module.addCompletionHint(node.fromStartPosition, hintEndPosition, false, true, fromListKeywordArray, dontHint)
        }

        return node;
    }

    private comesWindowClause(): boolean {
        return this.comesWord("window") && this.ct[1].tt == TokenType.identifier && this.ct[2].tt == TokenType.keywordAs
            && this.ct[3].tt == TokenType.leftBracket;
    }

    private parseColumnList(): ColumnNode[] {
        let columns: ColumnNode[] = [];

        do {
            let position = this.getCurrentPosition();

            if (this.comesToken(TokenType.multiplication, true)) {
                columns.push({ type: TokenType.allColumns, position: position, term: null });
                continue;
            }

            if (this.tt == TokenType.identifier && this.ct[1].tt == TokenType.dot && this.ct[2].tt == TokenType.multiplication) {
                let table: IdentifierNode = { type: TokenType.identifier, identifier: "" + this.cct.value, position: position };
                this.nextToken();
                this.nextToken();
                this.nextToken();
                columns.push({ type: TokenType.allColumns, position: position, term: null, table: table });
                continue;
            }

            if (this.comesToken(TokenType.keywordDistinct)) {
                this.pushError(ParserMessages.DistinctOnlyAfterSelect());
                this.nextToken();
            }

            if (this.comesToken([TokenType.keywordFrom, TokenType.semicolon, TokenType.endofSourcecode, TokenType.rightBracket])) {
                if (columns.length == 0) {
                    this.pushError(ParserMessages.ColumnListMissing());
                } else {
                    this.pushError(ParserMessages.TermExpected(this.getFoundText()));
                }
                break;
            }

            let term = this.parseTerm();
            if (term == null) break;

            let column: ColumnNode = {
                type: TokenType.column,
                term: term,
                position: term.position,
                termBegin: position,
                termEnd: this.cct.commentBefore?.position ?? this.getCurrentPosition(),
                nextTokenPosition: this.getCurrentPosition()
            }
            columns.push(column);

            let comesAs = this.comesToken(TokenType.keywordAs, true);
            if (this.comesToken([TokenType.identifier, TokenType.stringConstant])) {
                if (comesAs || !this.comesWindowClause()) {
                    column.alias = "" + this.cct.value;
                    this.nextToken();
                }
            } else if (comesAs) {
                this.expect(TokenType.identifier);
            }

            if (column.alias == null) this.edits.unnamedColumns.push(column);

        } while (this.comesToken(TokenType.comma, true));

        return columns;
    }

    private parseOrderByAndLimit(node: SelectNode) {
        if (this.comesToken(TokenType.keywordOrder)) {
            let orderStart = this.getCurrentPosition();
            node.orderByNode = this.parseOrderBy();
            this.module.addCompletionHint(orderStart, this.getCurrentPosition(), true, true, ["asc", "desc"]);
        }

        if (this.comesToken(TokenType.keywordLimit)) {
            node.limitNode = this.parseLimit();
        } else if (this.comesFetchClause()) {
            node.limitNode = this.parseFetchClause();
        }
    }

    private parseLimit(): LimitNode {
        let node: LimitNode = { type: TokenType.keywordLimit, position: this.getCurrentPosition(), numberOfRows: null };
        this.nextToken();
        node.numberOfRows = this.parseTerm();
        if (this.comesToken(TokenType.keywordOffset, true)) {
            node.offset = this.parseTerm();
        } else if (this.comesToken(TokenType.comma, true)) {    // limit <offset>, <number of rows>
            node.offset = node.numberOfRows;
            node.numberOfRows = this.parseTerm();
        }
        return node;
    }

    private comesFetchClause(): boolean {
        if (this.comesToken(TokenType.keywordOffset)) return true;
        return this.comesWord("fetch") && this.isWord(this.ct[1], "first", "next");
    }

    /** standard SQL: [offset <n> rows] fetch first <n> rows only -> limit <n> offset <n> */
    private parseFetchClause(): LimitNode {
        let node: LimitNode = { type: TokenType.keywordLimit, position: this.getCurrentPosition(), numberOfRows: null };
        let count = "-1";
        let offset = "0";

        if (this.comesToken(TokenType.keywordOffset, true)) {
            offset = this.cct.raw;
            node.offset = this.parseNumberOfRows();
            if (!this.skipWord("rows", "row")) this.expectWord("rows");
        }
        if (this.comesWord("fetch")) {
            this.nextToken();
            if (!this.skipWord("first", "next")) this.expectWord("first");
            if (this.comesWord("row", "rows")) {
                count = "1";
            } else {
                count = this.cct.raw;
                node.numberOfRows = this.parseNumberOfRows();
            }
            if (!this.skipWord("rows", "row")) this.expectWord("rows");
            this.expectWord("only");
        }

        node.numberOfRows ??= { type: TokenType.constantNode, position: node.position, constantType: TokenType.integerConstant, constant: Number(count) };
        this.edits.replace(node.position, this.lastToken.position, `limit ${count} offset ${offset}`);
        return node;
    }

    private parseNumberOfRows(): ConstantNode | null {
        let node: ConstantNode = { type: TokenType.constantNode, position: this.getCurrentPosition(), constantType: this.tt, constant: this.cct.value };
        return this.expect(TokenType.integerConstant) ? node : null;
    }

    private parseOrderBy(): OrderByNode[] {
        let orderPosition = this.getCurrentPosition();
        this.nextToken();   // skip "order"
        this.expect(TokenType.keywordBy, true);

        let nodes: OrderByNode[] = [];
        do {
            let position = this.getCurrentPosition();
            let column = this.parseTerm();
            if (column == null) break;
            this.skipWord("asc", "desc");
            if (this.skipWord("nulls") && !this.skipWord("first", "last")) this.expectWord("first");
            nodes.push({ type: TokenType.keywordOrder, position: position, orderPosition: orderPosition, column: column });
        } while (this.comesToken(TokenType.comma, true));

        return nodes;
    }

    // from

    private parseTableOrSubQuery(dontHint: string[]): TableOrSubqueryNode {

        let leftSide: TableOrSubqueryNode = this.parseAtomicTableOrSubQuery(dontHint);

        while (leftSide != null) {
            let position = this.getCurrentPosition();
            let isComma = this.comesToken(TokenType.comma);
            let operator = this.parseJoinOperator();
            if (operator == null) break;

            let node: JoinNode = {
                type: TokenType.keywordJoin,
                firstOperand: leftSide,
                secondOperand: this.parseAtomicTableOrSubQuery(dontHint),
                kind: operator.kind,
                isNatural: operator.isNatural,
                position: position,
            }
            leftSide = node;
            if (isComma || node.secondOperand == null) continue;

            let conditionPosition = this.getCurrentPosition();
            if (this.comesToken(TokenType.keywordOn, true)) {
                node.on = this.parseTerm();
            } else if (this.comesToken(TokenType.keywordUsing, true)) {
                node.using = this.parseColumnNames() ?? [];
            } else {
                continue;
            }
            if (node.isNatural) this.pushError(ParserMessages.NaturalJoinWithCondition(), "error", conditionPosition);
        }

        return leftSide;

    }

    private parseJoinOperator(): { kind: JoinKind, isNatural: boolean } | null {
        let kind: JoinKind = "inner";
        if (this.comesToken(TokenType.comma, true)) return { kind: kind, isNatural: false };

        let isNatural = this.comesToken(TokenType.keywordNatural, true);

        if (this.comesToken(TokenType.keywordLeft) || this.comesOuterJoin()) {
            kind = <JoinKind>this.cct.raw.toLowerCase();
            this.nextToken();
            this.skip(TokenType.keywordOuter);
        } else if (!this.comesToken([TokenType.keywordInner, TokenType.keywordCross], true)) {
            if (!isNatural && !this.comesToken(TokenType.keywordJoin)) return null;
        }
        return this.expect(TokenType.keywordJoin) ? { kind: kind, isNatural: isNatural } : null;
    }

    /** right [outer] join, full [outer] join */
    private comesOuterJoin(): boolean {
        return this.comesWord("right", "full") && [TokenType.keywordJoin, TokenType.keywordOuter].includes(this.ct[1].tt);
    }

    private parseAtomicTableOrSubQuery(dontHint: string[]): TableOrSubqueryNode {

        if (this.tt == TokenType.leftBracket) {
            let position = this.getCurrentPosition();
            if (this.isQueryAfterBracket()) {
                this.nextToken();
                let query = this.parseSelect();
                this.expect(TokenType.rightBracket);
                if (query == null) return null;
                return { type: TokenType.subquery, position: position, query: query, alias: this.parseTableAlias(dontHint) };
            }
            this.nextToken();
            let node = this.parseTableOrSubQuery(dontHint);
            this.expect(TokenType.rightBracket);
            return node;
        }

        let name = this.parseName(ParserMessages.TableIdentifierExpected);
        if (name == null) return null;

        let node: TableNode = {
            type: TokenType.table,
            identifier: name.name,
            alias: null,
            position: name.position
        }
        dontHint.push(node.identifier);
        node.alias = this.parseTableAlias(dontHint);
        return node;
    }

    /** Is the current bracket followed by a select statement? ((a join b) join c) and ((select ...) x join b) are tables. */
    private isQueryAfterBracket(): boolean {
        let next = this.ct[1];
        return next.tt == TokenType.keywordSelect || next.tt == TokenType.keywordValues
            || this.isWord(next, "with") && this.ct[2].tt == TokenType.identifier
            && [TokenType.identifier, TokenType.keywordAs, TokenType.leftBracket].includes(this.ct[3].tt);
    }

    private parseTableAlias(dontHint: string[]): string | null {
        if (!this.comesToken(TokenType.keywordAs, true)) {
            if (this.tt != TokenType.identifier || this.comesOuterJoin() || this.comesWindowClause() || this.comesFetchClause()
                || this.comesWith()) return null;
        }
        if (!this.expect(TokenType.identifier, false)) return null;
        let alias = "" + this.cct.value;
        this.nextToken();
        dontHint.push(alias);
        return alias;
    }

    // Terms

    private parseTermList(): TermNode[] {
        let terms: TermNode[] = [];
        do {
            let term = this.parseTerm();
            if (term == null) break;
            terms.push(term);
        } while (this.comesToken(TokenType.comma, true));
        return terms;
    }

    /** (1, 'a', 2 + 3) */
    protected parseRow(): TermNode[] | null {
        let bracketPosition = this.getCurrentPosition();
        if (!this.expect(TokenType.leftBracket)) return null;
        if (this.comesToken(TokenType.rightBracket)) {
            this.pushError(ParserMessages.RowWithoutValues(), "error", bracketPosition);
            this.nextToken();
            return null;
        }
        let row: TermNode[] = [];
        do {
            let value = this.parseValue();
            if (value == null) return null;
            row.push(value);
        } while (this.comesToken(TokenType.comma, true));
        return this.expect(TokenType.rightBracket) ? row : null;
    }

    /** A value in "insert into ... values" or "update ... set" may also be default, _binary 'text' (MySQL) or "text". */
    protected parseValue(): TermNode | null {
        let position = this.getCurrentPosition();
        let next = this.ct[1];

        if (this.comesToken(TokenType.keywordDefault, true)) return { type: TokenType.keywordDefault, position: position };

        if (this.comesWord("_binary") && [TokenType.stringConstant, TokenType.blobConstant].includes(next.tt)) {
            this.nextToken();
            let node: ConstantNode = { type: TokenType.constantNode, position: next.position, constantType: next.tt, constant: next.value };
            let text = "";
            if (next.tt == TokenType.stringConstant) {
                node.binaryText = "" + next.value;
                let bytes = Array.from(new TextEncoder().encode(node.binaryText));
                if (bytes.length == 1 && bytes[0] <= 1) {       // dumps contain values of type bit(1) in this form
                    node.constantType = TokenType.integerConstant;
                    node.constant = bytes[0];
                    text = "" + bytes[0];
                } else {
                    node.constantType = TokenType.blobConstant;
                    text = "x'" + bytes.map(b => b.toString(16).padStart(2, "0")).join("") + "'";
                }
                this.edits.replace(position, next.position, () => node.literal ?? text);
            } else {
                this.edits.replace(position, position, "");
            }
            this.nextToken();
            return node;
        }

        // MySQL: "text" is a constant
        if (this.cct.isDoubleQuotedIdentifier && [TokenType.comma, TokenType.rightBracket].includes(next.tt)) {
            let value = "" + this.cct.value;
            this.edits.replace(this.position, this.position, stringToLiteral(value));
            this.nextToken();
            return { type: TokenType.constantNode, position: position, constantType: TokenType.stringConstant, constant: value };
        }

        return this.parseTerm();
    }

    parseTerm(): TermNode | null {
        return this.parseBinary([TokenType.keywordOr], () => this.parseBinary([TokenType.keywordAnd], () => this.parseNot()));
    }

    /** Parses operands which are connected by operators with the same precedence. */
    private parseBinary(operators: TokenType[], parseOperand: () => TermNode | null): TermNode | null {
        let left = parseOperand();
        while (left != null && operators.includes(this.tt)) {
            let operator = this.tt;
            let position = this.getCurrentPosition();
            this.nextToken();
            let right = parseOperand();
            if (right == null) return null;
            left = { type: TokenType.binaryOp, position: position, operator: operator, firstOperand: left, secondOperand: right };
        }
        return left;
    }

    private parseNot(): TermNode | null {
        if (this.tt != TokenType.keywordNot) return this.parseComparison();

        let position = this.getCurrentPosition();
        this.nextToken();
        let operand = this.parseNot();
        return operand == null ? null : { type: TokenType.unaryOp, position: position, operator: TokenType.keywordNot, operand: operand };
    }

    /** =, <>, like, in, between, is: these operators have the same precedence. <, <=, >, >= bind stronger. */
    private parseComparison(): TermNode | null {
        let left = this.parseRelation();

        while (left != null) {
            let operator = this.tt;
            let position = this.getCurrentPosition();

            switch (operator) {
                case TokenType.equal:
                case TokenType.notEqual: {
                    this.nextToken();
                    if (this.comesQuantifier()) {
                        left = this.parseQuantifiedComparison(left, operator, position);
                        break;
                    }
                    let right = this.parseRelation();
                    if (right == null) return null;
                    left = { type: TokenType.binaryOp, position: position, operator: operator, firstOperand: left, secondOperand: right };
                    break;
                }
                case TokenType.keywordLike:
                case TokenType.keywordNotLike: {
                    this.nextToken();
                    let right = this.parseRelation();
                    if (right == null) return null;
                    let node: BinaryOpNode = { type: TokenType.binaryOp, position: position, operator: operator, firstOperand: left, secondOperand: right };
                    if (this.comesToken(TokenType.keywordEscape, true)) {
                        node.escape = this.parseRelation();
                        if (node.escape == null) return null;
                    } else if (right.type == TokenType.constantNode && ("" + right.constant).includes("\\")) {
                        // default in MySQL
                        this.edits.insertBefore(this.position, " escape '\\' ");
                    }
                    left = node;
                    break;
                }
                case TokenType.keywordIn:
                case TokenType.keywordNotIn: {
                    this.nextToken();
                    let right = this.parseOperandOfIn(left.type == TokenType.list);
                    if (right == null) return null;
                    left = { type: TokenType.binaryOp, position: position, operator: operator, firstOperand: left, secondOperand: right };
                    break;
                }
                case TokenType.keywordBetween:
                case TokenType.keywordNotBetween: {
                    this.nextToken();
                    let second = this.parseRelation();
                    if (second == null || !this.expect(TokenType.keywordAnd)) return null;
                    let third = this.parseRelation();
                    if (third == null) return null;
                    left = { type: TokenType.keywordBetween, position: position, firstOperand: left, secondOperand: second, thirdOperand: third };
                    break;
                }
                case TokenType.isNull:
                case TokenType.isNotNull:
                    this.nextToken();
                    left = { type: TokenType.unaryOp, position: position, operator: operator, operand: left };
                    break;
                case TokenType.keywordIs:
                case TokenType.isNot:
                    left = this.parseIs(left);
                    break;
                default:
                    if (this.comesWord("isnull", "notnull")) {
                        this.pushError(ParserMessages.UseIsNull(this.comesWord("isnull") ? "is null" : "is not null"));
                        return null;
                    }
                    return left;
            }
        }
        return null;
    }

    private parseIs(operand: TermNode): TermNode | null {
        let position = this.getCurrentPosition();
        let operator = this.cct.raw;
        this.nextToken();

        if (this.comesToken(TokenType.booleanConstant, true)) {
            return { type: TokenType.keywordIs, position: position, kind: "boolean", operand: operand };
        }
        if (this.comesWord("unknown")) {
            this.edits.replace(this.position, this.position, "null");
            this.nextToken();
            return { type: TokenType.keywordIs, position: position, kind: "boolean", operand: operand };
        }
        if (this.comesWord("distinct") || this.comesToken(TokenType.keywordDistinct)) {
            this.nextToken();
            if (!this.expect(TokenType.keywordFrom)) return null;
            let secondOperand = this.parseRelation();
            if (secondOperand == null) return null;
            return { type: TokenType.keywordIs, position: position, kind: "distinct", operand: operand, secondOperand: secondOperand };
        }

        this.pushError(ParserMessages.OnlyNullAfterIs(operator, operator.toLowerCase() == "is" ? "=" : "<>"), "error", position);
        return null;
    }

    private parseRelation(): TermNode | null {
        const operators = [TokenType.lower, TokenType.lowerOrEqual, TokenType.greater, TokenType.greaterOrEqual];
        let left = this.parseSum();
        while (left != null && operators.includes(this.tt)) {
            let operator = this.tt;
            let position = this.getCurrentPosition();
            this.nextToken();
            if (this.comesQuantifier()) return this.parseQuantifiedComparison(left, operator, position);
            let right = this.parseSum();
            if (right == null) return null;
            left = { type: TokenType.binaryOp, position: position, operator: operator, firstOperand: left, secondOperand: right };
        }
        return left;
    }

    private comesQuantifier(): boolean {
        return (this.comesToken(TokenType.keywordAll) || this.comesWord("any", "some")) && this.ct[1].tt == TokenType.leftBracket;
    }

    /** SQLite doesn't know any and all, but "= any" is the same as "in" and "<> all" is the same as "not in". */
    private parseQuantifiedComparison(left: TermNode, operator: TokenType, operatorPosition: TextPosition): TermNode | null {
        let isAll = this.comesToken(TokenType.keywordAll);
        let newOperator = operator == TokenType.equal && !isAll ? TokenType.keywordIn
            : operator == TokenType.notEqual && isAll ? TokenType.keywordNotIn : null;

        if (newOperator == null) {
            this.pushError(ParserMessages.QuantifierNotSupported(this.cct.raw), "error", this.getCurrentPosition());
            return null;
        }

        this.edits.replace(operatorPosition, this.position, newOperator == TokenType.keywordIn ? "in" : "not in");
        this.nextToken();
        let right = this.parseOperandOfIn(left.type == TokenType.list);
        if (right == null) return null;
        return { type: TokenType.binaryOp, position: operatorPosition, operator: newOperator, firstOperand: left, secondOperand: right };
    }

    private parseOperandOfIn(leftIsRow: boolean): SelectNode | ListNode | null {
        if (!this.comesToken(TokenType.leftBracket)) {
            this.pushError(ParserMessages.InNeedsSubqueryOrList());
            return null;
        }

        let position = this.getCurrentPosition();
        this.nextToken();

        if (this.comesQuery()) {
            let query = this.parseSelect();
            return this.expect(TokenType.rightBracket) ? query : null;
        }

        let firstElementPosition = this.position;
        let elements = this.parseTermList();
        if (elements.length == 0 || !this.expect(TokenType.rightBracket)) return null;

        // SQLite: (a, b) in (values (1, 2), (3, 4))
        if (leftIsRow && elements.every(e => e.type == TokenType.list)) this.edits.insertBefore(firstElementPosition, "values ");

        return { type: TokenType.list, position: position, elements: elements };
    }

    private parseSum(): TermNode | null {
        return this.parseBinary([TokenType.plus, TokenType.minus],
            () => this.parseBinary([TokenType.multiplication, TokenType.division, TokenType.modulo],
                () => this.parseBinary([TokenType.concatenation], () => this.parseUnary())));
    }

    private parseUnary(): TermNode | null {
        let position = this.getCurrentPosition();

        switch (this.tt) {
            case TokenType.keywordNot:
                return this.parseNot();
            case TokenType.plus:
            case TokenType.minus: {
                let operator = this.tt;
                this.nextToken();
                let operand = this.parseUnary();
                if (operand == null) return null;

                if (operand.type == TokenType.constantNode && typeof operand.constant == "number" && !operand.hasSign) {
                    operand.hasSign = true;
                    if (operator == TokenType.minus) operand.constant = -operand.constant;
                    if (operand.position.line == position.line) {
                        operand.position = { ...position, length: operand.position.column + operand.position.length - position.column, endOffset: operand.position.endOffset };
                    }
                    return operand;
                }
                return { type: TokenType.unaryOp, position: position, operator: operator, operand: operand };
            }
        }

        let term = this.parsePrimary();
        if (term != null && this.comesToken(TokenType.keywordCollate, true)) this.expect(TokenType.identifier);
        return term;
    }

    private parsePrimary(): TermNode | null {
        let position = this.getCurrentPosition();

        switch (this.tt) {
            case TokenType.leftBracket:
                return this.parseBracket();
            case TokenType.integerConstant:
            case TokenType.floatingPointConstant:
            case TokenType.stringConstant:
            case TokenType.booleanConstant:
            case TokenType.blobConstant:
            case TokenType.keywordNull:
                return this.parseConstant();
            case TokenType.keywordCase:
                return this.parseCase();
            case TokenType.keywordExists: {
                this.nextToken();
                if (!this.expect(TokenType.leftBracket)) return null;
                let query = this.parseSelect();
                if (!this.expect(TokenType.rightBracket) || query == null) return null;
                return { type: TokenType.keywordExists, position: position, query: query };
            }
            case TokenType.keywordLeft:
                if (this.ct[1].tt == TokenType.leftBracket) return this.parseMethodCall();
                break;
            case TokenType.identifier:
                return this.parseTermWithIdentifier();
            case TokenType.at:
                this.pushError(ParserMessages.VariablesNotSupported(this.cct.raw));
                return null;
        }

        this.pushError(this.isReservedWord() ? ParserMessages.TermExpectedInsteadOfKeyword(this.cct.raw) : ParserMessages.TermExpected(this.getFoundText()));
        return null;
    }

    protected parseConstant(): ConstantNode {
        let constantNode: ConstantNode = {
            constantType: this.tt,
            position: this.getCurrentPosition(),
            constant: this.cct.value,
            type: TokenType.constantNode
        }
        this.nextToken();

        return constantNode;
    }

    private parseTermWithIdentifier(): TermNode | null {
        let position = this.getCurrentPosition();
        let isQuoted = this.cct.isQuotedIdentifier;
        let identifier = "" + this.cct.value;
        let word = isQuoted ? "" : identifier.toLowerCase();
        let next = this.ct[1];

        if (next.tt == TokenType.leftBracket && !isQuoted) {
            switch (word) {
                case "cast": return this.parseCast();
                case "extract": if (this.ct[3].tt == TokenType.keywordFrom) return this.parseExtract();
            }
            if (currentTimeFunctions[word] != null) return this.parseCurrentTime(word);
            return this.parseMethodCall();
        }

        if (word.startsWith("current_") && currentTimeFunctions[word] != null && next.tt != TokenType.dot) return this.parseCurrentTime(word);

        // standard SQL: date '2025-01-31'
        if (["date", "time", "timestamp"].includes(word) && next.tt == TokenType.stringConstant) {
            this.edits.replace(position, position, "");
            this.nextToken();
            let constant = this.parseConstant();
            constant.datatype = <any>word;
            return constant;
        }

        this.nextToken();
        let left: IdentifierNode = { type: TokenType.identifier, identifier: identifier, position: position };
        if (isQuoted && this.lastToken.isDoubleQuotedIdentifier) left.isDoubleQuoted = true;
        if (!this.comesToken(TokenType.dot)) return left;

        let dotPosition = this.getCurrentPosition();
        this.nextToken();
        let right = this.parseName(ParserMessages.ColumnIdentifierExpected);
        if (right == null) {
            // code completion needs the node
            return { type: TokenType.dot, identifierLeft: left, identifierRight: { type: TokenType.identifier, identifier: "", position: this.getCurrentPosition() }, position: dotPosition };
        }
        return {
            type: TokenType.dot,
            identifierLeft: left,
            identifierRight: { type: TokenType.identifier, identifier: right.name, position: right.position },
            position: dotPosition
        };
    }

    private parseBracket(): TermNode | null {
        this.nextToken(); // skip (

        if (this.tt == TokenType.keywordSelect || this.tt == TokenType.keywordValues || this.comesWith()) {
            let query = this.parseSelect();
            return this.expect(TokenType.rightBracket) ? query : null;
        }

        let position = this.getCurrentPosition();
        let terms = this.parseTermList();
        if (terms.length == 0) return null;
        let rightBracketPosition = this.getCurrentPosition();
        if (!this.expect(TokenType.rightBracket)) return null;

        if (terms.length > 1) return { type: TokenType.list, position: position, elements: terms };
        return { type: TokenType.rightBracket, position: rightBracketPosition, termInsideBrackets: terms[0] };
    }

    private parseCase(): TermNode | null {
        let node: CaseNode = { type: TokenType.keywordCase, position: this.getCurrentPosition(), branches: [] };
        this.nextToken();

        if (this.tt != TokenType.keywordWhen) {
            node.operand = this.parseTerm();
            if (node.operand == null) return null;
        }

        if (!this.expect(TokenType.keywordWhen, false)) return null;
        while (this.comesToken(TokenType.keywordWhen, true)) {
            let when = this.parseTerm();
            if (when == null || !this.expect(TokenType.keywordThen)) return null;
            let then = this.parseTerm();
            if (then == null) return null;
            node.branches.push({ when: when, then: then });
        }

        if (this.comesToken(TokenType.keywordElse, true)) {
            node.elseTerm = this.parseTerm();
            if (node.elseTerm == null) return null;
        }

        return this.expectWord("end") ? node : null;
    }

    // Methods

    /** The value which "now" has when the statement is executed or, if it modifies data, was executed for the first time */
    private getEditForCurrentTime(kind: "date" | "time" | "datetime"): string | (() => string) {
        return this.modifiesData ? () => getCurrentTime(kind) : `${kind}('now', 'localtime')`;
    }

    private parseCurrentTime(word: string): TermNode {
        let kind = currentTimeFunctions[word];
        let position = this.getCurrentPosition();
        this.nextToken();
        let rightBracketPosition = this.lastToken.position;
        if (this.comesToken(TokenType.leftBracket, true)) {
            this.skip(TokenType.integerConstant);   // number of digits
            rightBracketPosition = this.getCurrentPosition();
            this.expect(TokenType.rightBracket);
        }
        this.edits.replace(position, this.lastToken.position, this.getEditForCurrentTime(kind));
        return {
            type: TokenType.callMethod, position: position, identifier: { "date": "curdate", "time": "curtime", "datetime": "now" }[kind],
            operands: [], commaPositions: [], rightBracketPosition: rightBracketPosition, distinctBeforeParameters: false
        };
    }

    /** cast(<term> as <data type>) */
    private parseCast(): TermNode | null {
        let position = this.getCurrentPosition();
        this.nextToken();
        this.nextToken();   // skip (
        let operand = this.parseTerm();
        if (operand == null) return null;

        let asPosition = this.getCurrentPosition();
        if (!this.expect(TokenType.keywordAs)) return null;

        let datatype = this.makeColumnDefinitionNode("", this.getCurrentPosition());
        let isSigned = this.comesWord("signed", "unsigned");    // MySQL
        if (isSigned) {
            this.nextToken();
            this.skipWord("integer", "int");
            datatype.baseType = null;
        } else {
            if (!this.parseDataType(datatype) || datatype.baseType == null) return null;
        }

        let typeEnd = this.lastToken.position;
        if (!this.expect(TokenType.rightBracket)) return null;

        let replaceFunction = (name: string, afterOperand: string) => {
            this.edits.replace(position, position, name);
            this.edits.replace(asPosition, typeEnd, afterOperand);
        }

        let parameters = datatype.parameters ?? [];
        switch (isSigned ? "integer" : datatype.baseType.category) {
            case "date":
            case "datetime":
            case "time":
                // SQLite would convert the text into a number
                replaceFunction(datatype.baseType.category, "");
                break;
            case "text":
                if (["varchar", "char"].includes(datatype.baseType.name) && parameters.length > 0) {
                    replaceFunction("substr", `, 1, ${parameters[0]}`);
                } else {
                    this.edits.replace(asPosition, typeEnd, "as text");
                }
                break;
            case "integer":
                this.edits.replace(asPosition, typeEnd, "as integer");
                break;
            case "float":
                if (["decimal", "numeric"].includes(datatype.baseType.name) && parameters.length > 0) {
                    replaceFunction("round", `, ${parameters[1] ?? 0}`);
                } else {
                    this.edits.replace(asPosition, typeEnd, "as real");
                }
                break;
        }

        return { type: TokenType.cast, position: position, operand: operand, datatype: isSigned ? null : datatype };
    }

    /** standard SQL: extract(year from <term>) -> year(<term>) */
    private parseExtract(): TermNode | null {
        let position = this.getCurrentPosition();
        this.nextToken();
        this.nextToken();
        let unit = this.cct.raw.toLowerCase();
        if (!["year", "month", "day", "hour", "minute", "second"].includes(unit)) {
            this.pushError(ParserMessages.ExtractUnitExpected(this.cct.raw));
            return null;
        }
        this.nextToken();
        this.nextToken();
        this.edits.replace(position, this.lastToken.position, unit + "(");
        let operand = this.parseTerm();
        let rightBracketPosition = this.getCurrentPosition();
        if (!this.expect(TokenType.rightBracket) || operand == null) return null;
        return {
            type: TokenType.callMethod, position: position, identifier: unit, operands: [operand], commaPositions: [],
            rightBracketPosition: rightBracketPosition, distinctBeforeParameters: false
        };
    }

    private parseMethodCall(): TermNode | null {
        let position = this.getCurrentPosition();
        let identifier = "" + this.cct.value;
        let name = identifier.toLowerCase();

        if (renamedFunctions[name] != null) this.edits.replace(position, position, renamedFunctions[name]);
        if (this.modifiesData && ["random", "rand"].includes(name)) this.pushError(ParserMessages.RandomNotAllowed(identifier));

        this.nextToken();
        this.nextToken();   // skip (

        let node: MethodcallNode = {
            type: TokenType.callMethod,
            position: position,
            identifier: identifier,
            operands: [],
            commaPositions: [],
            rightBracketPosition: null,
            distinctBeforeParameters: this.comesToken(TokenType.keywordDistinct, true)
        }
        if (!node.distinctBeforeParameters) this.skip(TokenType.keywordAll);
        node.parametersPosition = this.getCurrentPosition();

        if (this.tt != TokenType.rightBracket && !this.parseParameters(node, name)) return null;

        if (this.modifiesData && functionsWithTime.includes(name)) this.fixCurrentTime(node, name);

        node.rightBracketPosition = this.getCurrentPosition();
        if (!this.expect(TokenType.rightBracket)) return null;

        if (this.comesWord("filter") && this.ct[1].tt == TokenType.leftBracket) {
            this.nextToken();
            this.nextToken();
            if (!this.expect(TokenType.keywordWhere)) return null;
            node.filter = this.parseTerm();
            if (node.filter == null || !this.expect(TokenType.rightBracket)) return null;
        }

        if (this.comesWord("over") && [TokenType.leftBracket, TokenType.identifier].includes(this.ct[1].tt)) {
            this.nextToken();
            if (this.comesToken(TokenType.identifier)) {
                node.over = { type: TokenType.windowDefinition, position: this.getCurrentPosition(), name: "" + this.cct.value, partitionBy: [], orderBy: [] };
                this.nextToken();
            } else {
                node.over = this.parseWindowDefinition();
            }
        }

        node.nextTokenPosition = this.getCurrentPosition();
        return node;
    }

    private parseParameters(node: MethodcallNode, name: string): boolean {
        while (true) {
            if (this.comesToken(TokenType.multiplication)) {
                node.operands.push({ type: TokenType.allColumns, position: this.getCurrentPosition() });
                this.nextToken();
            } else {
                // position('a' in name): "in" isn't an operator here
                let operand = name == "position" && node.operands.length == 0 ? this.parseSum() : this.parseTerm();
                if (operand == null) return false;
                node.operands.push(operand);
            }

            // standard SQL: substring(a from 1 for 3) -> substring(a, 1, 3); position(a in b) -> position(a, b)
            let isSeparator = name == "position" && this.comesToken(TokenType.keywordIn)
                || ["substring", "substr"].includes(name) && (this.comesToken(TokenType.keywordFrom) || this.comesWord("for"));
            if (isSeparator) this.edits.replace(this.position, this.position, ",");

            if (!isSeparator && this.tt != TokenType.comma) break;
            node.commaPositions.push(this.getCurrentPosition());
            this.nextToken();
        }

        let orderPosition = this.getCurrentPosition();
        if (this.comesToken(TokenType.keywordOrder)) node.orderBy = this.parseOrderBy();

        // MySQL: group_concat(a order by b separator ';') -> group_concat(a, ';' order by b)
        if (this.comesWord("separator") && this.ct[1].tt == TokenType.stringConstant) {
            let separatorPosition = this.getCurrentPosition();
            this.nextToken();
            this.edits.insertBefore(orderPosition, ", " + stringToLiteral("" + this.cct.value) + " ");
            this.edits.replace(separatorPosition, this.position, "");
            node.operands.push(this.parseConstant());
        }
        return true;
    }

    /** date('now') has another value each time a statement is executed, therefore replace 'now' by the current time (UTC). */
    private fixCurrentTime(node: MethodcallNode, name: string) {
        let getTime = () => `'${new Date().toISOString().substring(0, 19).replace("T", " ")}'`;
        for (let operand of node.operands) {
            if (operand.type == TokenType.constantNode && ("" + operand.constant).toLowerCase() == "now") {
                this.edits.replace(operand.position, operand.position, getTime);
            }
        }
        let withoutTime = node.operands.length == (name == "strftime" ? 1 : 0);
        if (withoutTime) this.edits.insertBefore(this.position, () => (name == "strftime" ? ", " : "") + getTime());
    }

    /** (partition by a order by b rows between ...) */
    private parseWindowDefinition(): WindowDefinitionNode {
        let node: WindowDefinitionNode = { type: TokenType.windowDefinition, position: this.getCurrentPosition(), partitionBy: [], orderBy: [] };
        if (!this.expect(TokenType.leftBracket)) return node;

        if (this.comesWord("partition")) {
            this.nextToken();
            this.expect(TokenType.keywordBy);
            node.partitionBy = this.parseTermList();
        }
        if (this.comesToken(TokenType.keywordOrder)) node.orderBy = this.parseOrderBy();

        if (this.comesWord("rows", "range", "groups")) {
            this.nextToken();
            if (this.comesToken(TokenType.keywordBetween, true)) {
                this.parseFrameBound();
                this.expect(TokenType.keywordAnd);
            }
            this.parseFrameBound();
        }

        this.expect(TokenType.rightBracket);
        return node;
    }

    /** current row, unbounded preceding, 3 following, ... */
    private parseFrameBound() {
        if (this.skipWord("current")) {
            this.expectWord("row");
            return;
        }
        if (!this.skipWord("unbounded")) this.expect(TokenType.integerConstant);
        if (!this.skipWord("preceding", "following")) this.expectWord("preceding");
    }

}
