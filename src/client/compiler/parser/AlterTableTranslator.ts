import type { DatabaseStructure, DatabaseTool, QueryResult, TableStructure } from "../../sqljs-worker/DatabaseTools.js";
import { ForeignKeyError, makeAtomicScript, makeProbeScript, makeTranslatedStatement, TableChangedError } from "../../sqljs-worker/AtomicScript.js";
import { checkAlterTable, droppableKinds, findConstraint, findTable, getColumnType, getReferencedColumns, isIntegerType, isNameInUse } from "./AlterTableChecker.js";
import { AlterTableMessages } from "./AlterTableMessages.js";
import { AlterTableNode, CreateTableColumnNode } from "./AST.js";
import { ColumnAttribute, ColumnClause, containsName, IndexDefinition, indexToSQL, isTypeCheck, NamedConstraint, sameName, SQLiteTableDefinition } from "./SQLiteTableDefinition.js";
import { quoteIdentifier, stringToLiteral } from "./SQLQuoting.js";
import { defaultValueFits, SQLBaseType, SQLNumberEnumType, SQLTextEnumType, SQLType } from "./SQLTypes.js";
import { StatementCleaner } from "./StatementCleaner.js";

type RebuildOptions = {
    /** SQL expressions for the values of new or changed columns. Key: column name in lower case */
    values?: Map<string, string>,
    /** Columns which are filled by SQLite */
    omittedColumns?: string[],
    indexes?: IndexDefinition[],    // default: all existing indexes
    additionalStatements?: string[]
}

const floatTypes = ["decimal", "numeric", "double", "real", "float"];
const textTypes = ["varchar", "char", "text", "tinytext", "mediumtext", "longtext"];

function isType(type: SQLType | null, names: string[]): boolean {
    return type != null && names.indexOf(type.getBaseTypeName().toLowerCase()) >= 0;
}

/**
 * Translates alter table statements into statements SQLite is able to execute. SQLite itself only supports a small part of
 * alter table, so in most cases a new table is made, filled with the data and renamed afterwards:
 * https://www.sqlite.org/lang_altertable.html#otheralter
 */
export class AlterTableTranslator {

    private structure: DatabaseStructure;
    private table: TableStructure;
    private definition: SQLiteTableDefinition;
    private originalStatement: string;

    constructor(private databaseTool: Pick<DatabaseTool, "executeQuery" | "retrieveDatabaseStructure">) {

    }

    /**
     * Rejects with an Error (message for the user) if the change isn't possible.
     */
    async translate(node: AlterTableNode, originalStatement: string): Promise<string> {
        let action = node.actions[0];
        if (node.syntaxError != null) throw new Error(node.syntaxError);
        if (node.tableIdentifier == null || action == null) throw new Error(AlterTableMessages.NoValidAction());

        this.originalStatement = originalStatement;

        // preceding statements may have changed the structure
        this.structure = await new Promise(resolve => this.databaseTool.retrieveDatabaseStructure(resolve));

        let error = checkAlterTable(node, this.structure).find(problem => problem.level == "error");
        if (error != null) throw new Error(error.text);

        this.table = findTable(this.structure, node.tableIdentifier);
        this.definition = SQLiteTableDefinition.parse(this.table.name, this.table.completeSQL);

        let alterTable = `alter table ${quoteIdentifier(this.table.name)} `;

        switch (action.kind) {
            case "renameTable":
                return this.makeStatement(alterTable + `rename to ${quoteIdentifier(action.newName.name)};`);
            case "renameColumn":
                return this.makeStatement(alterTable + `rename column ${quoteIdentifier(action.column.name)} to ${quoteIdentifier(action.newName.name)};`);
            case "addColumn":
                return this.addColumn(action.columnDef);
            case "dropColumn":
                return this.dropColumn(this.definition.getColumn(action.column.name));
            case "setDataType":
                return this.setDataType(this.definition.getColumn(action.column.name), action.columnDef);
            case "modifyColumn":
                return this.modifyColumn(this.definition.getColumn(action.column.name), action.columnDef);
            case "setDefault":
                return this.setDefault(this.definition.getColumn(action.column.name), action.defaultValue);
            case "dropDefault":
                return this.setDefault(this.definition.getColumn(action.column.name), null);
            case "setNotNull":
                await this.checkNoNullValues(action.column.name);
                return this.makeStatement(alterTable + `alter column ${quoteIdentifier(action.column.name)} set not null;`);
            case "dropNotNull":
                return this.makeStatement(alterTable + `alter column ${quoteIdentifier(action.column.name)} drop not null;`);
            case "addPrimaryKey":
                return this.addPrimaryKey(action.columns.map(c => this.definition.getColumn(c.name).name), action.constraintName);
            case "addForeignKey":
                return this.addForeignKey(action.foreignKeyInfo);
            case "addIndex":
                return this.addIndex(action.columns.map(c => this.definition.getColumn(c.name).name), action.unique, action.indexName?.name);
            case "dropPrimaryKey":
                return this.dropConstraint(this.definition.getNamedConstraints().find(c => c.kind == "primary"));
            case "dropConstraint":
            case "dropForeignKey":
            case "dropIndex":
                return this.dropConstraint(findConstraint(this.table, action.constraint.name, droppableKinds[action.kind]));
            case "renameIndex": {
                let index = this.table.indexes.find(i => sameName(i.name, action.index.name));
                return this.makeScript([
                    `drop index ${quoteIdentifier(index.name)};`,
                    indexToSQL({ ...index, name: action.newName.name }, this.table.name)
                ]);
            }
            default:
                throw new Error(AlterTableMessages.NoValidAction());
        }
    }

    // Actions

    private async addColumn(columnDef: CreateTableColumnNode): Promise<string> {
        let column = this.makeColumnClause(columnDef);
        let additionalStatements = columnDef.isUnique && !columnDef.isPrimary ? [this.makeIndexStatement([column.name], true)] : [];

        let hasDefaultValue = columnDef.defaultValue != null && columnDef.defaultValue.toLowerCase() != "null";
        let needsValue = (columnDef.notNull || columnDef.isPrimary) && !hasDefaultValue;

        if (!columnDef.isPrimary && !columnDef.isAutoIncrement && !needsValue && !(columnDef.foreignKeyInfo != null && hasDefaultValue)) {
            let statement = `alter table ${quoteIdentifier(this.table.name)} add column ${SQLiteTableDefinition.columnToSQL(column)};`;
            return additionalStatements.length == 0 ? this.makeStatement(statement) : this.makeScript([statement, ...additionalStatements]);
        }

        let options: RebuildOptions = { additionalStatements: additionalStatements };
        if (columnDef.isAutoIncrement) {
            options.omittedColumns = [column.name];     // existing records are numbered by SQLite
        } else {
            let value = hasDefaultValue ? "" + columnDef.defaultValue : this.getImplicitDefault(columnDef.baseType);
            if (value == null) {
                if (this.table.size > 0) throw new Error(AlterTableMessages.NoImplicitDefault(column.name, columnDef.baseType.toString()));
                value = "null";
            }
            options.values = new Map([[column.name.toLowerCase(), value]]);
        }

        this.definition.columns.push(column);
        return this.rebuildTable(options);
    }

    /**
     * MySQL uses these values for existing records if a column with "not null" but without default value is added.
     */
    private getImplicitDefault(type: SQLBaseType): string | null {
        if (type instanceof SQLTextEnumType) return stringToLiteral(type.values[0] ?? "");
        if (type instanceof SQLNumberEnumType) return "" + type.values[0];
        if (isType(type, textTypes)) return "''";
        if (isIntegerType(type) || isType(type, floatTypes) || type.name == "boolean") return "0";
        return null;    // date, time, ...
    }

    private async dropColumn(column: ColumnClause): Promise<string> {

        await this.checkColumnIsNotUsedByViews(column);

        let changedIndexes = this.table.indexes.filter(i => i.columns.some(c => sameName(c.name, column.name)));
        let newIndexes = changedIndexes
            .map(i => ({ ...i, columns: i.columns.filter(c => !sameName(c.name, column.name)) }))
            .filter(i => i.columns.length > 0)
            .map(i => ({ ...i, sql: indexToSQL(i, this.table.name) }));

        let keys = this.definition.getNamedConstraints()
            .filter(c => (c.kind == "primary" || c.kind == "unique") && containsName(c.columns, column.name));

        if (keys.length == 0) {
            let statement = `alter table ${quoteIdentifier(this.table.name)} drop column ${quoteIdentifier(column.name)};`;
            if (changedIndexes.length == 0) return statement;
            return this.makeScript([
                ...changedIndexes.map(i => `drop index ${quoteIdentifier(i.name)};`),
                statement,
                ...newIndexes.map(i => i.sql)
            ]);
        }

        for (let key of keys) {
            let constraint = key.tableConstraint;
            if (constraint == null) continue;   // vanishes together with the column
            constraint.columns = constraint.columns.filter(c => !sameName(c, column.name));
            if (constraint.columns.length == 0) {
                if (constraint.kind == "primary" && this.definition.isWithoutRowId()) {
                    throw new Error(AlterTableMessages.StructureNotSupported(this.table.name));
                }
                this.definition.removeConstraint(key);
            } else {
                constraint.text = this.makeKeyText(constraint.kind == "primary" ? "primary key" : "unique",
                    constraint.columns.map(c => this.definition.getColumn(c).name));
            }
        }

        this.definition.columns = this.definition.columns.filter(c => c != column);

        return this.rebuildTable({
            indexes: this.table.indexes.filter(i => changedIndexes.indexOf(i) < 0).concat(newIndexes)
        });
    }

    /**
     * If a view contains a column in double quotes and the column doesn't exist any more, then SQLite interprets it as string
     * constant without reporting an error. But SQLite is able to rename columns correctly, so rename the column temporarily and
     * look what has changed.
     */
    private async checkColumnIsNotUsedByViews(column: ColumnClause) {
        let results = await this.query(makeProbeScript([
            `create temp table "__sqlide_master" as select type, name, sql from main.sqlite_master;`,
            `alter table ${quoteIdentifier(this.table.name)} rename column ${quoteIdentifier(column.name)} to "__sqlide_probe";`,
            `select m.type, m.name from main.sqlite_master m join temp."__sqlide_master" old on m.type = old.type and m.name = old.name`,
            `where m.type in ('view', 'trigger') and m.sql is not old.sql;`
        ]));

        let users = (results[0]?.values ?? []).map(row => row[0] == "view" ? AlterTableMessages.UsedByView(row[1]) : AlterTableMessages.UsedByTrigger(row[1]));
        if (users.length > 0) throw new Error(AlterTableMessages.ColumnInUse(column.name, users));
    }

    /** Only the type changes, all other attributes stay. */
    private async setDataType(column: ColumnClause, columnDef: CreateTableColumnNode): Promise<string> {
        let newColumn = this.makeColumnClause({ ...columnDef, identifier: column.name });
        if (SQLiteTableDefinition.isAutoincrement(column)) newColumn.type = "integer";     // SQLite allows autoincrement only for this type

        let typeChecks = newColumn.attributes;
        newColumn.attributes = column.attributes.filter(a => !isTypeCheck(column, a)).map(a => ({ ...a })).concat(typeChecks);

        let defaultValue = newColumn.attributes.find(a => a.kind == "default");
        if (defaultValue != null) this.convertDefaultValue(defaultValue, columnDef.baseType);

        return this.replaceColumn(column, newColumn, columnDef);
    }

    private convertDefaultValue(attribute: ColumnAttribute, newType: SQLBaseType) {
        let match = attribute.text.match(/^default\s+(?:'([^]*)'|([+-]?[\d.]+))$/i);
        if (match == null) return;  // null or an expression

        let value = match[1] == null ? match[2] : match[1].replace(/''/g, "'");
        let isNumber = value.trim() != "" && !isNaN(Number(value));
        let becomesText = isType(newType, textTypes) || newType instanceof SQLTextEnumType;

        let constantType = SQLBaseType.getBaseType(becomesText || !isNumber ? "text" : (Number.isInteger(Number(value)) ? "integer" : "double"));
        if (!defaultValueFits(constantType, value, newType)) throw new Error(AlterTableMessages.DefaultDoesntFit());

        if (becomesText) attribute.text = "default " + stringToLiteral(value);
        else if (isNumber) attribute.text = "default " + Number(value);
    }

    /**
     * As in MySQL the new definition replaces the old one completely, but keys, foreign keys and check constraints stay.
     */
    private async modifyColumn(column: ColumnClause, columnDef: CreateTableColumnNode): Promise<string> {
        let newColumn = this.makeColumnClause({ ...columnDef, identifier: column.name });

        let has = (kind: ColumnAttribute["kind"]) => SQLiteTableDefinition.hasAttribute(newColumn, kind);
        let isPrimaryKeyColumn = containsName(this.definition.getPrimaryKeyColumns(), column.name);

        for (let attribute of column.attributes) {
            switch (attribute.kind) {
                case "primary":
                    if (!has("primary")) {
                        newColumn.attributes.unshift({ ...attribute, text: attribute.text.replace(/\s+autoincrement\b/i, "") });
                    }
                    break;
                case "notNull":
                    if (!has("notNull") && isPrimaryKeyColumn) newColumn.attributes.push(attribute);
                    break;
                case "references":
                    if (!has("references")) newColumn.attributes.push(attribute);
                    break;
                case "unique":
                    newColumn.attributes.push(attribute);
                    break;
                case "check":
                    if (!isTypeCheck(column, attribute)) newColumn.attributes.push(attribute);
                    break;
            }
        }

        if (has("primary")) {
            // possibly the column is primary key by a separate constraint: primary key(id)
            this.definition.constraints = this.definition.constraints.filter(c => c.kind != "primary");
        }

        if (has("notNull") || has("primary")) await this.checkNoNullValues(column.name);

        let additionalStatements: string[] = [];
        if (columnDef.isUnique && !this.isUniqueColumn(column.name)) {
            await this.checkUniqueness([column.name]);
            additionalStatements.push(this.makeIndexStatement([column.name], true));
        }

        return this.replaceColumn(column, newColumn, columnDef, additionalStatements);
    }

    private async replaceColumn(column: ColumnClause, newColumn: ColumnClause, columnDef: CreateTableColumnNode, additionalStatements?: string[]): Promise<string> {
        SQLiteTableDefinition.markAsChanged(newColumn);

        let value = this.getConversion(column.name, getColumnType(this.table, column.name), columnDef.baseType);
        await this.checkValuesFit(column.name, value, newColumn.type, columnDef);

        this.definition.columns.splice(this.definition.columns.indexOf(column), 1, newColumn);

        return this.rebuildTable({ values: new Map([[column.name.toLowerCase(), value]]), additionalStatements: additionalStatements });
    }

    private async setDefault(column: ColumnClause, value: string | null): Promise<string> {
        column.attributes = column.attributes.filter(a => a.kind != "default");
        if (value != null) column.attributes.push({ kind: "default", text: "default " + value });
        SQLiteTableDefinition.markAsChanged(column);
        return this.rebuildTable();
    }

    private async addPrimaryKey(columns: string[], name?: string): Promise<string> {
        for (let columnName of columns) {
            await this.checkNoNullValues(columnName);
            let column = this.definition.getColumn(columnName);
            if (SQLiteTableDefinition.hasAttribute(column, "notNull")) continue;
            column.attributes = column.attributes.filter(a => a.kind != "null");
            column.attributes.unshift({ kind: "notNull", text: "not null" });
            SQLiteTableDefinition.markAsChanged(column);
        }
        await this.checkUniqueness(columns);

        this.definition.constraints.push({ kind: "primary", name: name, columns: columns, text: this.makeKeyText("primary key", columns) });
        return this.rebuildTable();
    }

    private async addForeignKey(fki: CreateTableColumnNode["foreignKeyInfo"]): Promise<string> {
        let columns = fki.columns.map(c => this.definition.getColumn(c.name).name);
        let referencedTable = findTable(this.structure, fki.referencesTable);
        let referencedColumns = getReferencedColumns(fki, referencedTable).map(name => referencedTable.columns.find(c => sameName(c.name, name)).name);

        let childColumns = columns.map(c => "child." + quoteIdentifier(c));
        let from = `from ${quoteIdentifier(this.table.name)} as child where ${childColumns.map(c => c + " is not null").join(" and ")} and not exists ` +
            `(select 1 from ${quoteIdentifier(referencedTable.name)} as parent where ` +
            `${referencedColumns.map((c, i) => `parent.${quoteIdentifier(c)} = ${childColumns[i]}`).join(" and ")})`;
        let count = await this.queryNumber(`select count(*) ${from};`);
        if (count > 0) {
            let examples = await this.queryExamples(`select distinct ${childColumns.join(", ")} ${from} limit 3;`);
            throw new Error(columns.length == 1
                ? AlterTableMessages.OrphansExist(columns[0], referencedTable.name + "." + referencedColumns[0], count, examples)
                : AlterTableMessages.OrphanCombinationsExist(columns, `${referencedTable.name}(${referencedColumns.join(", ")})`, count, examples));
        }

        this.definition.constraints.push({
            kind: "foreign",
            name: fki.name ?? this.definition.getNextForeignKeyName(),
            columns: columns,
            text: new StatementCleaner().cleanForeignKeyInfo({
                ...fki, name: undefined, columns: columns.map(c => ({ name: c, position: null })),
                referencesTable: referencedTable.name, referencesColumns: referencedColumns.map(c => ({ name: c, position: null }))
            })
        });
        return this.rebuildTable();
    }

    private async addIndex(columns: string[], unique: boolean, name?: string): Promise<string> {
        if (unique) await this.checkUniqueness(columns);
        return this.makeScript([this.makeIndexStatement(columns, unique, name)]);
    }

    private async dropConstraint(constraint: NamedConstraint): Promise<string> {
        if (constraint.attribute == null && constraint.tableConstraint == null) {
            return this.makeScript([`drop index ${quoteIdentifier(constraint.name)};`]);
        }

        // constraint belongs to another instance of SQLiteTableDefinition
        let ownConstraint = this.definition.getNamedConstraints().find(c => c.kind == constraint.kind && c.name == constraint.name);
        this.definition.storeForeignKeyNames();
        this.definition.removeConstraint(ownConstraint);

        return this.rebuildTable();
    }

    // Making SQL

    /** Definition of a column in the same way as in create table statements */
    private makeColumnClause(columnDef: CreateTableColumnNode): ColumnClause {
        // unique constraints are made as index, so that they can be dropped by name
        let sql = new StatementCleaner().cleanColumnDef({ ...columnDef, isUnique: false }, []);
        let column = SQLiteTableDefinition.parseColumn(sql);

        let reference = column.attributes.find(a => a.kind == "references");
        if (reference != null) {
            reference.name = this.definition.getNextForeignKeyName();
            SQLiteTableDefinition.markAsChanged(column);
        }
        return column;
    }

    private makeKeyText(keywords: string, columns: string[]): string {
        return `${keywords}(${columns.map(c => quoteIdentifier(c)).join(", ")})`;
    }

    private makeIndexStatement(columns: string[], unique: boolean, name?: string): string {
        if (name == null) {
            let baseName = this.table.name + "_" + columns.join("_");
            name = baseName;
            for (let i = 2; isNameInUse(this.structure, name); i++) name = baseName + "_" + i;
        }
        return indexToSQL({
            name: name, unique: unique, sql: null, rest: "", columns: columns.map(c => ({ name: c, text: quoteIdentifier(c) }))
        }, this.table.name);
    }

    /** For statements which SQLite can execute directly. They don't conflict with changes made by others at the same time. */
    private makeStatement(statement: string): string {
        return makeTranslatedStatement(this.originalStatement, statement);
    }

    private makeScript(statements: string[]): string {
        return makeAtomicScript({ table: this.table.name, columns: this.table.columns.map(c => c.name) }, this.originalStatement, statements);
    }

    /**
     * Makes a script which replaces the table by a new one according to this.definition.
     */
    private async rebuildTable(options: RebuildOptions = {}): Promise<string> {
        this.definition.storeForeignKeyNames();

        let oldDefinition = SQLiteTableDefinition.parse(this.table.name, this.table.completeSQL);
        let table = quoteIdentifier(this.table.name);

        let newName = this.table.name + "__new";
        while (isNameInUse(this.structure, newName)) newName += "_";
        let newTable = quoteIdentifier(newName);

        let columns = this.definition.columns.filter(c => !SQLiteTableDefinition.hasAttribute(c, "generated")
            && !containsName(options.omittedColumns ?? [], c.name));

        // Without order by SQLite might read the records in the order of an index.
        let rowid = ["rowid", "_rowid_", "oid"].find(name => oldDefinition.getColumn(name) == null);
        let orderBy = oldDefinition.isWithoutRowId() || rowid == null ? "" : ` order by ${rowid}`;

        let statements = [
            this.definition.toSQL(newName),
            `insert into ${newTable}(${columns.map(c => quoteIdentifier(c.name)).join(", ")})\n` +
            `   select ${columns.map(c => options.values?.get(c.name.toLowerCase()) ?? quoteIdentifier(c.name)).join(", ")} from ${table}${orderBy};`
        ];

        if ([oldDefinition, this.definition].every(d => d.columns.some(c => SQLiteTableDefinition.isAutoincrement(c)))) {
            // Otherwise ids of deleted records would be assigned again.
            let name = stringToLiteral(this.table.name);
            statements.push(
                `delete from sqlite_sequence where name = ${stringToLiteral(newName)};`,
                `insert into sqlite_sequence(name, seq) select ${stringToLiteral(newName)}, seq from sqlite_sequence where name = ${name};`
            );
        }

        let triggers = await this.query(`select sql from sqlite_master where type = 'trigger' and lower(tbl_name) = lower(${stringToLiteral(this.table.name)});`);

        statements.push(
            `drop table ${table};`,
            // otherwise SQLite reports an error because the table doesn't exist at the moment, if there are views which use it
            `pragma legacy_alter_table = on;`,
            `alter table ${newTable} rename to ${table};`,
            `pragma legacy_alter_table = off;`,
            ...(options.indexes ?? this.table.indexes).map(i => this.withSemicolon(i.sql)),
            ...(triggers[0]?.values ?? []).map(row => this.withSemicolon(row[0])),
            ...(options.additionalStatements ?? [])
        );

        return this.makeScript(statements);
    }

    private withSemicolon(sql: string): string {
        return sql.trim().endsWith(";") ? sql : sql + ";";
    }

    // Checking and converting data

    /**
     * SQL expression which converts the values of a column as MySQL does. Values which can't be converted stay as they are,
     * so that they are found by checkValuesFit.
     */
    private getConversion(column: string, oldType: SQLType | null, newType: SQLBaseType): string {
        let c = quoteIdentifier(column);
        let isDateTime = isType(newType, ["datetime", "timestamp"]);

        if (isIntegerType(newType) && !isIntegerType(oldType)) {
            let number = `cast(${c} as numeric)`;
            return `case when ${c} = ${number} and typeof(${number}) = 'real' then round(${number}) else ${c} end`;
        }

        if (isType(newType, textTypes) && isType(oldType, floatTypes)) {
            return `case when typeof(${c}) = 'real' and ${c} = cast(${c} as integer) then cast(${c} as integer) else ${c} end`;     // 12 instead of 12.0
        }

        if (isDateTime && !isType(oldType, ["datetime", "timestamp"])) {
            return `case when typeof(${c}) = 'text' and isDate(${c}) then ${c} || ' 00:00:00' else ${c} end`;
        }

        if (isType(newType, ["date"]) && isType(oldType, ["datetime", "timestamp"])) return `substr(${c}, 1, 10)`;
        if (isType(newType, ["time"]) && isType(oldType, ["datetime", "timestamp"])) return `substr(${c}, 12)`;

        return c;
    }

    /**
     * Not all errors would be detected by the check constraints of the new table, e.g. there is none for decimal. Besides
     * this the user should see which values cause the problem.
     */
    private async checkValuesFit(column: string, value: string, sqliteType: string, columnDef: CreateTableColumnNode) {
        let type = columnDef.baseType;
        let conditions: string[] = [];

        if (isIntegerType(type)) conditions.push("typeof(v) = 'integer'");
        else if (isType(type, floatTypes)) conditions.push("typeof(v) in ('integer', 'real')");

        let check = type.checkFunction("v", columnDef.parameters ?? [0, 0]);
        if (check != "") conditions.push(check.replace(/^check/, ""));

        if (conditions.length == 0) return;

        // The values are converted in the same way as on inserting them into the new table, as column v has the same type.
        let doesntFit = `from temp."__sqlide_fit" where v is not null and not (${conditions.join(" and ")})`;
        let results = await this.query(makeProbeScript([
            `create temp table "__sqlide_fit"(original, v ${sqliteType});`,
            `insert into temp."__sqlide_fit" select ${quoteIdentifier(column)}, ${value} from ${quoteIdentifier(this.table.name)};`,
            `select count(*) ${doesntFit};`,
            `select distinct original ${doesntFit} limit 3;`
        ]));

        let count = results[0].values[0][0];
        if (count > 0) {
            let typeText = type.toString() + (columnDef.parameters?.length > 0 ? `(${columnDef.parameters.join(", ")})` : "");
            throw new Error(AlterTableMessages.ValuesDontFit(column, typeText, count, results[1].values.map(row => this.formatValue(row[0]))));
        }
    }

    private async checkNoNullValues(column: string) {
        let count = await this.queryNumber(`select count(*) from ${quoteIdentifier(this.table.name)} where ${quoteIdentifier(column)} is null;`);
        if (count > 0) throw new Error(AlterTableMessages.NullValuesExist(column, count));
    }

    private async checkUniqueness(columns: string[]) {
        let list = columns.map(c => quoteIdentifier(c));
        let examples = await this.queryExamples(`select ${list.join(", ")} from ${quoteIdentifier(this.table.name)} ` +
            `where ${list.map(c => c + " is not null").join(" and ")} group by ${list.join(", ")} having count(*) > 1 limit 3;`);
        if (examples.length > 0) throw new Error(AlterTableMessages.DuplicatesExist(columns, examples));
    }

    private isUniqueColumn(column: string): boolean {
        let isColumn = (columns: string[]) => columns.length == 1 && sameName(columns[0], column);
        return this.definition.getNamedConstraints().some(c => (c.kind == "unique" || c.kind == "primary") && isColumn(c.columns))
            || this.table.indexes.some(i => i.unique && i.rest == "" && isColumn(i.columns.map(c => c.name)));
    }

    private formatValue(value: any): string {
        if (typeof value != "string") return "" + value;
        return "'" + (value.length > 30 ? value.substring(0, 30) + "..." : value) + "'";
    }

    private async queryExamples(sql: string): Promise<string[]> {
        return ((await this.query(sql))[0]?.values ?? []).map(row => row.map(value => this.formatValue(value)).join(", "));
    }

    private async queryNumber(sql: string): Promise<number> {
        return (await this.query(sql))[0].values[0][0];
    }

    private query(sql: string): Promise<QueryResult[]> {
        return new Promise((resolve, reject) => {
            this.databaseTool.executeQuery(sql, resolve, (error) => reject(new Error(translateAlterTableError(error))));
        });
    }

}

/** Translates errors which SQLite or the worker report when executing alter table */
export function translateAlterTableError(error: string): string {

    if (error.startsWith(TableChangedError)) {
        return AlterTableMessages.TableChangedMeanwhile(JSON.parse(error.substring(TableChangedError.length))[0]);
    }

    if (error.startsWith(ForeignKeyError)) {
        let tables: string[] = JSON.parse(error.substring(ForeignKeyError.length));
        return AlterTableMessages.ForeignKeyFailed(tables[0], tables[1]);
    }

    error = error.replace(/__new_*(?=\.|$)/g, "");  // name of the new table while it's being filled

    let match = error.match(/^error in view (.*?)(?: after [\w ]+)?: (.*)$/);
    if (match != null) return AlterTableMessages.BrokenView(match[1], match[2]);

    match = error.match(/^(\w[\w ]*) constraint failed: (.*)$/);
    switch (match?.[1]) {
        case "UNIQUE": return AlterTableMessages.UniqueFailed(match[2]);
        case "NOT NULL": return AlterTableMessages.NotNullFailed(match[2]);
        case "CHECK": return AlterTableMessages.CheckFailed(match[2]);
    }

    if (error.startsWith("foreign key mismatch")) return AlterTableMessages.ForeignKeyMismatch();

    return error;
}
