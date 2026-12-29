import { Lexer } from "../client/compiler/lexer/Lexer.js";
import { TokenType } from "../client/compiler/lexer/Token.js";
import { AlterTableNode, ConstantNode, CreateTableColumnNode, CreateTableNode, NameWithPosition, TermNode } from "../client/compiler/parser/AST.js";
import { Module } from "../client/compiler/parser/Module.js";
import { Parser, SQLStatement } from "../client/compiler/parser/Parser.js";
import { quoteIdentifier, stringToLiteral } from "../client/compiler/parser/SQLQuoting.js";
import { SQLBaseType } from "../client/compiler/parser/SQLTypes.js";
import { StatementCleaner } from "../client/compiler/parser/StatementCleaner.js";
import { MainBase } from "../client/main/MainBase.js";
import { SymbolResolverMessages } from "../client/compiler/parser/SymbolResolverMessages.js";
import { DatabaseMessages } from "../client/main/gui/language/DatabaseMessages.js";
import { messageToText } from "./StringTools.js";
import { LoadableDatabase } from "./DatabaseLoader.js";
import { DatabaseTool } from "../client/sqljs-worker/DatabaseTools.js";
import * as zip from "@zip.js/zip.js";
import { GUIFile } from "../client/compiler/parser/GUIFile.js";

export class MySqlImporter {

    private createTableNodes: CreateTableNode[];
    private tableModifyingNodes: AlterTableNode[];

    /** Messages about parts of the file which can't be imported */
    private problems: string[] = [];

    /** false if a web page loads a predefined database: the user can't do anything about the problems */
    private isInteractive: boolean = false;

    constructor(private main: MainBase) {

    }

    private reportStatement(sql: string, error: string) {
        let shortened = sql.trim().replace(/\s+/g, " ");
        if (shortened.length > 100) shortened = shortened.substring(0, 100) + "...";
        this.problems.push(messageToText(error) + "\n" + shortened);
    }

    /** Tells the user what's missing in the imported database. */
    private showProblems() {
        if (this.problems.length == 0) return;
        console.log(this.problems);
        if (!this.isInteractive) return;
        const maxCount = 10;
        let list = this.problems.slice(0, maxCount).map(problem => "- " + problem);
        if (this.problems.length > maxCount) list.push(DatabaseMessages.importMoreProblems(this.problems.length - maxCount));
        alert(DatabaseMessages.importProblems() + "\n\n" + list.join("\n\n"));
    }

    async loadFromUrl(url: string): Promise<LoadableDatabase> {
        if (url == null) return;

        let text = null;
        if (url.endsWith(".zip")) {
            text = await this.unzipURL(url);
        } else {
            text = await (await fetch(url)).text();
        }

        return this.importFromText(text);
    }

    async loadFromFile(file: globalThis.File): Promise<LoadableDatabase> {
        if (file == null) return;
        this.isInteractive = true;

        if (file.name.endsWith(".zip")) {
            let text = await this.unzipFile(file);
            return this.importFromText(text);
        } else {

            return new Promise<LoadableDatabase>(
                (resolve, reject) => {
                    var reader = new FileReader();
                    reader.onload = (event) => {
                        let text = <string>event.target.result;
                        resolve(this.importFromText(text));
                    };
                    reader.readAsText(file);
                }
            )


        }
    }

    async unzipURL(url: string): Promise<string> {
        const reader = new zip.ZipReader(new zip.HttpReader(url));
        return this.unzipIntern(reader);
    }

    async unzipFile(file: globalThis.File): Promise<string> {
        // create a BlobReader to read with a ZipReader the zip from a Blob object
        const reader = new zip.ZipReader(new zip.BlobReader(file));
        return this.unzipIntern(reader);
    }

    async unzipIntern(reader: any): Promise<string> {
        // get all entries from the zip
        let entries = await reader.getEntries();
        entries = entries.filter(entry => entry.filename.endsWith(".sql"))
        let text: string = "";
        if (entries.length) {
            for(let entry of entries){
                // get first entry content as text by using a TextWriter
                text += await entry.getData(
                    // writer
                    new zip.TextWriter(),
                    // options
                    {
                        onprogress: (index, max) => {
                            // onprogress callback
                        }
                    }
                );
            }
        }

        // close the ZipReader
        await reader.close();

        return text;
    }

    /**
     * Prepares constructs of dumps which lexer and parser don't know. Line breaks are preserved.
     */
    private preprocess(text: string): string {
        text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");

        // Triggers and procedures are written with another delimiter: delimiter ;; ... ;; delimiter ;
        text = text.replace(/^[ \t]*delimiter[ \t]+(?!;[ \t]*$)\S+[ \t]*$[^]*?(?:^[ \t]*delimiter[ \t]+;[ \t]*$|$(?![^]))/gim, (block) => {
            this.problems.push(DatabaseMessages.importTriggersOmitted());
            return block.replace(/[^\n]+/g, "");
        });

        // mysqldump: /*!50001 CREATE ALGORITHM=UNDEFINED */ /*!50013 DEFINER=... */ /*!50001 VIEW `v` AS select ... */;
        return text.replace(/^(?:\/\*!\d{5} (?:[^*]|\*(?!\/))*\*\/\s*)+;/gm, (block) => {
            let content = block.replace(/\/\*!\d{5} ((?:[^*]|\*(?!\/))*)\*\//g, "$1");
            return /^\s*create\s[^]*\bview\b/i.test(content) ? content : block;
        });
    }

    private async importFromText(text: string): Promise<LoadableDatabase> {
        if (text == null) return null;

        this.problems = [];
        text = this.preprocess(text);

        let lexer: Lexer = new Lexer(true);
        let lexOutput = lexer.lex(text);

        let parser: Parser = new Parser(true);

        let file = new GUIFile(this.main, "imported.sql", text);
        let m: Module = new Module(file, this.main);
        m.tokenList = lexOutput.tokens;
        m.errors[0] = lexOutput.errors;

        parser.parse(m);

        for (let statement of m.sqlStatements) {
            statement.sql = text.substring(statement.from.offset, statement.endOffset) + ";";
            if (statement.hasErrors) this.reportStatement(statement.sql, statement.firstError);
        }

        // Statements with syntax errors would possibly do something else.
        let statements = m.sqlStatements.filter(st => !st.hasErrors && st.ast.type != TokenType.omittedeStatement);

        this.createTableNodes = statements.map(st => st.ast).filter(ast => ast.type == TokenType.keywordCreate);
        this.tableModifyingNodes = statements.map(st => st.ast).filter(ast => ast.type == TokenType.keywordAlter);

        let names = this.createTableNodes.map(node => node.identifier.toLocaleLowerCase());

        // The alterations are integrated into the create table statements.
        statements = statements.filter(st => st.ast.type != TokenType.keywordAlter);

        for (let tmn of this.tableModifyingNodes) {
            let createTableNode = this.findCreateTableNode(tmn.tableIdentifier);
            if (createTableNode == null) {
                this.problems.push(SymbolResolverMessages.TableUnknown(tmn.tableIdentifier));
                continue;
            }

            for (let action of tmn.actions) {
                switch (action.kind) {
                    case "addPrimaryKey":
                        createTableNode.combinedPrimaryKeyColumns = action.columns.map(c => c.name);
                        createTableNode.columnList.forEach(c => c.isPrimary = false);
                        break;
                    case "modifyColumn":
                        let columnNode = this.findCreateTableColumnNode(createTableNode, action.column.name);
                        if (columnNode != null && action.columnDef.baseType != null) {
                            createTableNode.columnList.splice(createTableNode.columnList.indexOf(columnNode), 1, action.columnDef);
                        }
                        break;
                    case "addForeignKey":
                        createTableNode.foreignKeyInfoList.push(action.foreignKeyInfo);
                        break;
                    case "addIndex":
                        // SQLite: names of indexes are unique within the whole database
                        let name = (action.indexName?.name ?? action.columns.map(c => c.name).join("_")) + "_idx";
                        if (names.indexOf(name.toLocaleLowerCase()) >= 0) name = createTableNode.identifier + "_" + name;
                        names.push(name.toLocaleLowerCase());
                        statements.push(this.makeCreateIndexStatement(createTableNode.identifier, name, action.unique, action.columns));
                        break;
                    case "tableOption":
                        break;
                    default:
                        this.problems.push(DatabaseMessages.importAlterTableOmitted(tmn.tableIdentifier, action.kind));
                }
            }
        }

        this.createTableNodes.forEach(node => this.checkAutoIncrement(node));
        this.convertBinaryColumns(statements);

        return this.makeDatabase(statements);
    }

    /**
     * Some dumps contain numbers or texts in columns of type binary(n) or varbinary(n), e.g. _binary '1' for true. In MySQL they
     * can be compared with numbers and texts, but a blob in SQLite is never equal to them. Therefore such a column gets the type
     * - int if all values are whole numbers,
     * - varchar(n) if all values are readable.
     * Otherwise it remains a blob.
     */
    private convertBinaryColumns(statements: SQLStatement[]) {
        for (let node of this.createTableNodes) {
            for (let column of node.columnList) {
                if (column.binaryLength == null) continue;

                let constants = this.findConstantsOfColumn(statements, node, column);
                if (constants == null || constants.length == 0) continue;
                let contents = constants.map(c => this.getContent(c.node));

                let hasDefault = column.defaultValue != null && column.defaultValue.toLowerCase() != "null";
                if (hasDefault) contents.push(this.getContentOfDefault(column.defaultValue));
                if (contents.includes(null)) continue;

                let literals: string[];
                if (contents.every(c => /^(0|-?[1-9]\d{0,14})$/.test(c))) {      // 007 would lose its zeros
                    literals = contents;
                } else if (contents.every(c => c == "\0" || c == "\x01")) {
                    literals = contents.map(c => "" + c.charCodeAt(0));
                } else if (contents.every(c => this.isReadable(c))) {
                    literals = contents.map(c => stringToLiteral(c));
                } else {
                    continue;
                }

                constants.forEach(({ node: constant, statement }, i) => {
                    if (constant.binaryText != null) {
                        constant.literal = literals[i];
                    } else if (constant.constantType == TokenType.blobConstant) {
                        statement.edits.replace(constant.position, constant.position, literals[i]);
                    }
                    // SQLite converts all other constants to the type of the column.
                });

                if (hasDefault) column.defaultValue = literals[literals.length - 1];
                let isText = literals[0].startsWith("'");
                column.baseType = SQLBaseType.getBaseType(isText ? "varchar" : "int");
                column.parameters = isText ? [column.binaryLength] : undefined;
            }
        }
    }

    /** All values except null which are inserted into the column. Returns null if there are others than constants. */
    private findConstantsOfColumn(statements: SQLStatement[], table: CreateTableNode, column: CreateTableColumnNode): { node: ConstantNode, statement: SQLStatement }[] | null {
        let isSame = (a: string, b: string) => a.toLocaleLowerCase() == b.toLocaleLowerCase();
        let constants: { node: ConstantNode, statement: SQLStatement }[] = [];

        for (let statement of statements) {
            let ast = statement.ast;
            if (ast.type != TokenType.keywordInsert || !isSame(ast.table.identifier, table.identifier)) continue;
            if (ast.select != null) return null;

            let index = ast.columnList.length > 0 ? ast.columnList.findIndex(c => isSame(c.identifier, column.identifier)) : table.columnList.indexOf(column);
            if (index < 0) continue;

            for (let row of ast.values) {
                let value: TermNode = row[index];
                if (value == null || value.type == TokenType.keywordDefault) continue;
                if (value.type != TokenType.constantNode) return null;
                if (value.constantType != TokenType.keywordNull) constants.push({ node: value, statement: statement });
            }
        }
        return constants;
    }

    /** Returns null if the constant isn't valid text. */
    private getContent(node: ConstantNode): string | null {
        if (node.binaryText != null) return this.removePadding(node.binaryText);
        switch (node.constantType) {
            case TokenType.blobConstant: return this.decodeText("" + node.constant);
            case TokenType.stringConstant:
            case TokenType.integerConstant: return "" + node.constant;
            default: return null;
        }
    }

    /** @param sql e.g. 'abc', x'4142' or 12 */
    private getContentOfDefault(sql: string): string | null {
        if (/^x'/i.test(sql)) return this.decodeText(sql);
        if (/^'[^]*'$/.test(sql)) return sql.substring(1, sql.length - 1).replace(/''/g, "'");
        return /^-?\d+$/.test(sql) ? sql : null;
    }

    /** @param hex 0x4142 or x'4142' */
    private decodeText(hex: string): string | null {
        let digits = hex.replace(/^(0x|x')|'$/gi, "");
        let bytes = Uint8Array.from(digits.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
        try {
            return this.removePadding(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes));
        } catch (error) {
            return null;
        }
    }

    /** MySQL fills up values of type binary(n) with \0. */
    private removePadding(text: string): string {
        return text.replace(/([^\0])\0+$/, "$1");
    }

    private isReadable(text: string): boolean {
        return !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ufffd]/.test(text);
    }

    /**
     * SQLite allows autoincrement only if the column is the only one of the primary key.
     */
    private checkAutoIncrement(node: CreateTableNode) {
        for (let column of node.columnList) {
            if (!column.isAutoIncrement || column.isPrimary) continue;
            let primaryKey = node.combinedPrimaryKeyColumns.map(c => c.toLocaleLowerCase());
            if (primaryKey.length == 1 && primaryKey[0] == column.identifier.toLocaleLowerCase()) {
                node.combinedPrimaryKeyColumns = [];
                column.isPrimary = true;
            } else if (primaryKey.length > 0 || node.columnList.some(c => c.isPrimary)) {
                column.isAutoIncrement = false;
            }
        }
    }

    private makeCreateIndexStatement(table: string, name: string, unique: boolean, columns: NameWithPosition[]): SQLStatement {
        return {
            from: null, to: null, hasErrors: false, hasSyntaxErrors: false, hasWarnings: false,
            ast: {
                type: TokenType.keywordIndex,
                columns: columns,
                indexIdentifier: { name: name, position: null },
                tableIdentifier: { name: table, position: null },
                unique: unique,
                ifNotExists: false,
                position: null, endPosition: null, symbolTable: null
            },
            sql: `create ${unique ? 'unique ' : ''}index ${quoteIdentifier(name)} on ${quoteIdentifier(table)}(${columns.map(c => quoteIdentifier(c.name)).join(", ")});`,
            resultTypes: []
        }
    }

    private findCreateTableNode(tableIdentifier: string): CreateTableNode {
        tableIdentifier = tableIdentifier.toLocaleLowerCase();
        return this.createTableNodes.find(node => node.identifier.toLocaleLowerCase() == tableIdentifier);
    }

    private findCreateTableColumnNode(tableNode: CreateTableNode, columnIdentifier: string) {
        columnIdentifier = columnIdentifier.toLocaleLowerCase();
        return tableNode.columnList.find(columnNode => columnNode.identifier.toLocaleLowerCase() == columnIdentifier)
    }

    private async makeDatabase(statements: SQLStatement[]): Promise<LoadableDatabase> {

        let statementCleaner: StatementCleaner = new StatementCleaner();

        let sqlStatements: string[] = [];
        for (let statement of statements) {
            try {
                sqlStatements.push(statementCleaner.clean(statement, false));
            } catch (error) {
                this.reportStatement(statement.sql, error.message);
            }
        }
        sqlStatements.unshift("PRAGMA foreign_keys = OFF;");
        sqlStatements.push("PRAGMA foreign_keys = ON;")

        let dbTool = new DatabaseTool(this.main);

        let promise = new Promise<LoadableDatabase>((resolve, reject) => {
            dbTool.initializeWorker(null, sqlStatements, (errors) => {
                for (let error of errors) {
                    let [, message, sql] = error.match(/^Error while setting up database: ([^]*?), query: ([^]*)$/) ?? [null, error, ""];
                    this.reportStatement(sql, message);
                }
                this.showProblems();

                dbTool.export((buffer) => {
                    resolve({
                        binDump: buffer
                    })
                }, (error) => {
                    reject(error);
                })
            });

        })

        return promise;

    }


}