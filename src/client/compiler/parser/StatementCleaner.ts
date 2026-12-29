import { TokenType } from "../lexer/Token.js";
import { ConstantNode, CreateTableColumnNode, CreateTableNode, ForeignKeyInfo, InsertNode, NameWithPosition } from "./AST.js";
import { CreateTableMessages } from "./CreateTableMessages.js";
import { SQLStatement } from "./Parser.js";
import { makeTranslatedStatement } from "../../sqljs-worker/AtomicScript.js";
import { translateTimeSums } from "./TimeSumTranslator.js";
import { quoteIdentifier, quoteReservedIdentifiers, stringToLiteral } from "./SQLQuoting.js";

export class StatementCleaner {

    MaxRowsPerInsert: number = 300;

    clean(statement: SQLStatement): string {
        switch (statement.ast.type) {
            case TokenType.keywordCreate:   // Create Table statement
                statement.sqlCleaned = this.cleanCreateTableStatement(statement.ast);
                return statement.sqlCleaned;
            case TokenType.keywordInsert:
                if(statement.ast.select != null){
                    return this.cleanOtherStatement(statement);
                } else {
                    statement.sqlCleaned = this.cleanInsertStatement(statement.ast);
                    return statement.sqlCleaned;
                }
            default:
                return this.cleanOtherStatement(statement);
        }
    }

    private cleanOtherStatement(statement: SQLStatement): string {
        let translated = translateTimeSums(statement);
        let sql = quoteReservedIdentifiers(translated);
        // The write history shows the original statement.
        if (translated != statement.sql) sql = makeTranslatedStatement(statement.sql, sql);
        if (sql != statement.sql) statement.sqlCleaned = sql;
        return sql;
    }


    cleanInsertStatement(ast: InsertNode): string {
        let statementHeader: string = `insert into ${this.escapeIdentifier(ast.table.identifier)}`;

        if (ast.columnList != null && ast.columnList.length > 0) {
            statementHeader += `(${ast.columnList.map(c => this.escapeIdentifier(c.identifier)).join(", ")})`;
        }

        statementHeader += '\nvalues';

        let st = "";

        let lines: string[] = [];
        if (ast.values != null && ast.values.length > 0) {
            for (let vline of ast.values) {
                lines.push(`\n(${vline.map(v => this.cleanValue(v)).join(", ")})`);
            }
            //st += lines.join(",\n");
        }

        while (lines.length > 0) {
            st += statementHeader;
            st += lines.splice(0, Math.max(this.MaxRowsPerInsert, lines.length)).join(",\n");
            st += ";\n";
        }

        return st;

    }

    cleanValue(v: ConstantNode) {
        if (v.constantType == TokenType.stringConstant) {
            return stringToLiteral(v.constant);
        } else {
            return v.constant;
        }
    }

    cleanCreateTableStatement(ast: CreateTableNode): string {
        let st: string = `create table ${ast.ifNotExists ? " if not exists" : ""} ${this.escapeIdentifier(ast.identifier)}(\n   `;

        st += ast.columnList.map(column => this.cleanColumnDef(column, ast.combinedPrimaryKeyColumns.map(c => c.toLocaleLowerCase()))).join(",\n   ");
        if (ast.foreignKeyInfoList != null && ast.foreignKeyInfoList.length > 0) {
            st += ",\n   " + ast.foreignKeyInfoList.map(fki => this.cleanForeignKeyInfo(fki)).join(",\n   ");
        }

        let pkc = ast.combinedPrimaryKeyColumns.slice(); //.map(s => s.toLocaleLowerCase());
        for (let column of ast.columnList) {
            let c = column.identifier;
            if (column.isAutoIncrement && pkc.indexOf(c) >= 0) {
                pkc.splice(pkc.indexOf(c), 1);
            }
        }

        if (pkc.length > 0) {
            st += `,\n   ${this.constraintPraefix(ast.primaryKeyName)}primary key(${this.escapeIdentifiers(pkc).join(", ")})`;
        }

        if (ast.uniqueConstraints.length > 0) {
            st += ",\n   " + ast.uniqueConstraints.map(uk => this.constraintPraefix(uk.name) + 'unique(' + this.escapeIdentifiers(uk.columns).join(", ") + ")").join(",\n   ");
        }

        st += '\n);';

        return st;
    }

    constraintPraefix(name: string | undefined): string {
        return name ? `constraint ${this.escapeIdentifier(name)} ` : "";
    }

    cleanForeignKeyInfo(fki: ForeignKeyInfo): string {
        let fkiString = this.constraintPraefix(fki.name) + `foreign key (${this.cleanColumnNames(fki.columns)}) ` + this.cleanReferences(fki);
        if (fki.onDelete) {
            fkiString += ` on delete ` + fki.onDelete;
        }
        if (fki.onUpdate) {
            fkiString += ` on update ` + fki.onUpdate;
        }
        return fkiString;
    }

    private cleanReferences(fki: ForeignKeyInfo): string {
        if (!fki.referencesTable || fki.referencesColumns == null) return "references";     // syntax error, so SQLite shall report one, too
        let references = "references " + this.escapeIdentifier(fki.referencesTable);
        // without columns the primary key is referenced
        return fki.referencesColumns.length == 0 ? references : references + `(${this.cleanColumnNames(fki.referencesColumns)})`;
    }

    private cleanColumnNames(columns: NameWithPosition[]): string {
        return this.escapeIdentifiers(columns.map(c => c.name)).join(", ");
    }

    cleanColumnDef(column: CreateTableColumnNode, combinedPrimaryKeyColumns: string[]): string {

        // The parser has already reported an error, but statements with errors are executed, too.
        if (column.baseType == null) throw new Error(CreateTableMessages.DatatypeMissing(column.identifier));

        let type = column.baseType.getSQLiteType();
        if (type == "int" && column.isAutoIncrement) {
            type = "integer";
        }

        let st: string = `${this.escapeIdentifier(column.identifier)} ${type}`;
        if (column.parameters != null && column.parameters.length > 0 && !column.isAutoIncrement) {
            st += `(${column.parameters.join(", ")})`;
        }
        if (column.notNull || combinedPrimaryKeyColumns.indexOf(column.identifier.toLocaleLowerCase()) >= 0) {
            st += " not null";
        }
        if (column.defaultValue != null) {
            st += " default " + column.defaultValue;
        }
        if (column.isPrimary || column.isAutoIncrement) {
            st += " primary key";
        }
        if (column.isAutoIncrement) {
            st += " autoincrement";
        }
        if (column.isUnique && !column.isPrimary && !column.isAutoIncrement) {
            st += " unique";
        }
        if (column.foreignKeyInfo != null) {
            let fki = column.foreignKeyInfo;
            st += " " + this.constraintPraefix(fki.name) + this.cleanReferences(fki);
            if(fki.onDelete){
                st += " on delete " + fki.onDelete;
            }
            if(fki.onUpdate){
                st += " on update " + fki.onUpdate;
            }
        }
        if (column.collate != null) {
            let collate = column.collate.toLocaleLowerCase();
            if (["binary", "nocase", "rtrim"].indexOf(collate) >= 0) {
                st += " collate " + collate;
            }
        }
        let parameters = column.parameters ? column.parameters : [0, 0];
        let checkFunction = column.baseType.checkFunction(this.escapeIdentifier(column.identifier), parameters);
        if (checkFunction != "") {
            st += " " + checkFunction;
        }
        return st;
    }

    escapeIdentifier(id: string){
        return quoteIdentifier(id);
    }

    escapeIdentifiers(list: string[]):string[] {
        return list.map(this.escapeIdentifier);
    }

}