import { Lexer } from "../client/compiler/lexer/Lexer.js";
import { TokenType } from "../client/compiler/lexer/Token.js";
import { AlterTableNode, CreateTableNode, InsertNode } from "../client/compiler/parser/AST.js";
import { Module } from "../client/compiler/parser/Module.js";
import { Parser, SQLStatement } from "../client/compiler/parser/Parser.js";
import { quoteIdentifier } from "../client/compiler/parser/SQLQuoting.js";
import { StatementCleaner } from "../client/compiler/parser/StatementCleaner.js";
import { MainBase } from "../client/main/MainBase.js";
import { LoadableDatabase } from "./DatabaseLoader.js";
import { DatabaseTool } from "../client/sqljs-worker/DatabaseTools.js";
import * as zip from "@zip.js/zip.js";
import { GUIFile } from "../client/compiler/parser/GUIFile.js";

export class MySqlImporter {

    private createTableNodes: CreateTableNode[];
    private insertNodes: InsertNode[];
    private tableModifyingNodes: AlterTableNode[];

    constructor(private main: MainBase) {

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

    private async importFromText(text: string): Promise<LoadableDatabase> {
        if (text == null) return null;

        let lexer: Lexer = new Lexer();
        let lexOutput = lexer.lex(text);

        let parser: Parser = new Parser();

        let file = new GUIFile(this.main, "imported.sql", text);
        let m: Module = new Module(file, this.main);
        m.tokenList = lexOutput.tokens;

        parser.parse(m);

        this.createTableNodes = m.sqlStatements.filter(st => st.ast.type == TokenType.keywordCreate).map(st => <CreateTableNode>st.ast);
        this.insertNodes = m.sqlStatements.filter(st => st.ast.type == TokenType.keywordInsert).map(st => <InsertNode>st.ast);
        this.tableModifyingNodes = m.sqlStatements.filter(st => st.ast.type == TokenType.keywordAlter).map(st => <AlterTableNode>st.ast);

        // The alterations are integrated into the create table statements.
        let statements = m.sqlStatements.filter(st => st.ast.type != TokenType.keywordAlter);
        let names = this.createTableNodes.map(node => node.identifier.toLocaleLowerCase());

        for (let tmn of this.tableModifyingNodes) {
            let createTableNode = this.findCreateTableNode(tmn.tableIdentifier);
            if (createTableNode == null) continue;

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
                        statements.push(this.makeCreateIndexStatement(createTableNode.identifier, name, action.unique, action.columns.map(c => c.name)));
                        break;
                }
            }
        }

        this.createTableNodes.forEach(node => this.checkAutoIncrement(node));

        return this.makeDatabase(statements);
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

    private makeCreateIndexStatement(table: string, name: string, unique: boolean, columns: string[]): SQLStatement {
        return {
            acceptedBySQLite: true,
            from: null, to: null, hasErrors: false,
            ast: {
                type: TokenType.keywordIndex,
                columnIdentifier: columns.join(", "),
                indexIdentifier: name,
                tableIdentifier: table,
                unique: unique,
                position: null, endPosition: null, symbolTable: null
            },
            sql: `create ${unique ? 'unique ' : ''}index ${quoteIdentifier(name)} on ${quoteIdentifier(table)}(${columns.map(c => quoteIdentifier(c)).join(", ")});`,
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

        let sqlStatements: string[] = statements.filter(st => st.ast.type != TokenType.omittedeStatement)
            .map(st => statementCleaner.clean(st));
        sqlStatements.unshift("PRAGMA foreign_keys = OFF;");
        sqlStatements.push("PRAGMA foreign_keys = ON;")

        let dbTool = new DatabaseTool(this.main);

        let promise = new Promise<LoadableDatabase>((resolve, reject) => {
            dbTool.initializeWorker(null, sqlStatements, () => {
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