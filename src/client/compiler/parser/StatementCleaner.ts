import { makeTranslatedStatement } from "../../sqljs-worker/AtomicScript.js";
import { TokenType } from "../lexer/Token.js";
import { CheckInfo, CreateTableColumnNode, CreateTableNode, ForeignKeyInfo, NameWithPosition } from "./AST.js";
import { CreateTableMessages } from "./CreateTableMessages.js";
import { SQLStatement } from "./Parser.js";
import { containsName, sameName } from "./SQLiteTableDefinition.js";
import { quoteIdentifier } from "./SQLQuoting.js";
import { translateStatement } from "./StatementTranslator.js";

/**
 * Translates statements which modify the database into statements SQLite can execute. They are stored and executed each time the
 * database is loaded.
 */
export class StatementCleaner {

    /** Longer statements are stored only once, not together with the original statement. */
    static MaxLengthWithOriginal: number = 20000;

    /**
     * @param storeOriginal If the statement is changed, then its original text is stored as comment for the write history.
     */
    clean(statement: SQLStatement, storeOriginal: boolean = true): string {
        if (statement.ast.type == TokenType.keywordCreate && statement.ast.asSelect == null) {
            statement.sqlCleaned = this.cleanCreateTableStatement(statement.ast);
            return statement.sqlCleaned;
        }

        let { sql, isTranslated } = translateStatement(statement);
        if (isTranslated && storeOriginal && statement.sql.length <= StatementCleaner.MaxLengthWithOriginal) {
            sql = makeTranslatedStatement(statement.sql, sql);
        }
        if (sql != statement.sql) statement.sqlCleaned = sql;
        return sql;
    }

    cleanCreateTableStatement(ast: CreateTableNode): string {
        let autoIncrementColumn = ast.columnList.find(c => c.isAutoIncrement);
        let primaryKey = ast.combinedPrimaryKeyColumns;

        let definitions = ast.columnList.map(column => this.cleanColumnDef(column, primaryKey));

        definitions.push(...ast.foreignKeyInfoList.map(fki => this.cleanForeignKeyInfo(fki)));

        if (primaryKey.length > 0) {
            // In SQLite a column with autoincrement has to be the only one of the primary key.
            let isPartOfColumn = primaryKey.length == 1 && autoIncrementColumn != null && sameName(primaryKey[0], autoIncrementColumn.identifier);
            let keyword = autoIncrementColumn == null ? "primary key" : "unique";
            if (!isPartOfColumn) {
                definitions.push(`${this.constraintPraefix(ast.primaryKeyName)}${keyword}(${this.escapeIdentifiers(primaryKey).join(", ")})`);
            }
        }

        definitions.push(...ast.uniqueConstraints.map(uk => `${this.constraintPraefix(uk.name)}unique(${this.escapeIdentifiers(uk.columns).join(", ")})`));
        definitions.push(...ast.checks.map(check => this.cleanCheck(check)));

        return `create table ${ast.ifNotExists ? " if not exists" : ""} ${this.escapeIdentifier(ast.identifier)}(\n   ${definitions.join(",\n   ")}\n);`;
    }

    private cleanCheck(check: CheckInfo): string {
        return `${this.constraintPraefix(check.name)}check(${check.getText()})`;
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
        if (fki.isDeferred) fkiString += " deferrable initially deferred";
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

        if (column.baseType == null) throw new Error(CreateTableMessages.DatatypeMissing(column.identifier));

        let type = column.baseType.getSQLiteType();
        if (column.isAutoIncrement) {
            type = "integer";
        }

        let st: string = `${this.escapeIdentifier(column.identifier)} ${type}`;
        if (column.parameters != null && column.parameters.length > 0 && !column.isAutoIncrement) {
            st += `(${column.parameters.join(", ")})`;
        }
        if (column.notNull || containsName(combinedPrimaryKeyColumns, column.identifier)) {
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
            if (fki.isDeferred) st += " deferrable initially deferred";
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
        for (let check of column.checks ?? []) st += " " + this.cleanCheck(check);
        return st;
    }

    escapeIdentifier(id: string){
        return quoteIdentifier(id);
    }

    escapeIdentifiers(list: string[]):string[] {
        return list.map(this.escapeIdentifier);
    }

}