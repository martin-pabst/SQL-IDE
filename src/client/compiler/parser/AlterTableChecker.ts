import type { DatabaseStructure, TableStructure } from "../../sqljs-worker/DatabaseTools.js";
import type { ErrorLevel } from "../lexer/Lexer.js";
import { TextPosition } from "../lexer/Token.js";
import { AlterTableMessages } from "./AlterTableMessages.js";
import { CreateTableMessages } from "./CreateTableMessages.js";
import { AlterTableNode, CreateTableColumnNode, ForeignKeyInfo, NameWithPosition } from "./AST.js";
import { ColumnClause, ConstraintKind, containsName, getNamedConstraintsAndIndexes, NamedConstraint, sameName, sqlContainsIdentifier, SQLiteTableDefinition } from "./SQLiteTableDefinition.js";
import { Column } from "./SQLTable.js";
import { defaultValueFits, SQLType } from "./SQLTypes.js";

export type AlterTableProblem = {
    text: string,
    position: TextPosition,
    level: ErrorLevel
}

const integerTypes = ["int", "integer", "tinyint", "smallint", "mediumint", "bigint"];

export function isIntegerType(type: SQLType | null): boolean {
    return type != null && integerTypes.indexOf(type.getBaseTypeName()) >= 0;
}

export function findTable(structure: DatabaseStructure, name: string): TableStructure | undefined {
    return structure?.tables.find(t => sameName(t.name, name));
}

export function getColumnType(table: TableStructure, column: string): SQLType | null {
    let columnStructure = table?.columns.find(c => sameName(c.name, column));
    return columnStructure == null ? null : Column.fromColumnStructure(columnStructure, null).type;
}

export function findConstraint(table: TableStructure, name: string, kinds: ConstraintKind[]): NamedConstraint | undefined {
    return getNamedConstraintsAndIndexes(table).find(c => kinds.indexOf(c.kind) >= 0 && sameName(c.name, name));
}

export function isNameInUse(structure: DatabaseStructure, name: string): boolean {
    return structure.tables.some(t => sameName(t.name, name) || (t.indexes ?? []).some(i => sameName(i.name, name)));
}

/** Foreign keys which refer to the given column. */
function getReferencingColumns(structure: DatabaseStructure, table: TableStructure, column: string): { table: TableStructure, column: string }[] {
    let list: { table: TableStructure, column: string }[] = [];
    for (let t of structure.tables) {
        for (let fk of t.foreignKeys) {
            if (!sameName(fk.referencedTable, table.name)) continue;
            fk.columns.forEach((c, i) => {
                if (sameName(fk.referencedColumns[i], column)) list.push({ table: t, column: c });
            });
        }
    }
    return list;
}

/** "references p" without columns refers to the primary key of p. */
export function getReferencedColumns(fki: ForeignKeyInfo, referencedTable: TableStructure): string[] {
    return fki.referencesColumns.length == 0 ? referencedTable.primaryKey : fki.referencesColumns.map(c => c.name);
}

function sameColumns(columns1: string[], columns2: string[]): boolean {
    return columns1.length == columns2.length && columns1.every(c => containsName(columns2, c));
}

/** Are the columns together a primary key or unique? As in SQLite a key which consists of only some of them doesn't count. */
export function isUnique(table: TableStructure, columns: string[], except?: NamedConstraint): boolean {
    return getNamedConstraintsAndIndexes(table).some(c => (c.kind == "primary" || c.kind == "unique")
        && sameColumns(c.columns, columns)
        && !(except != null && c.kind == except.kind && c.name == except.name));
}

function typesMatch(type1: SQLType | null, type2: SQLType | null): boolean {
    if (type1 == null || type2 == null) return true;
    return type1.canCastTo(type2) || type2.canCastTo(type1);
}

/**
 * Checks everything that depends on the statement and on the structure of the database, but not on its data. It's used by
 * SymbolResolver to show errors in the editor and by AlterTableTranslator right before execution.
 */
export function checkAlterTable(node: AlterTableNode, structure: DatabaseStructure): AlterTableProblem[] {

    let problems: AlterTableProblem[] = [];
    let push = (text: string, position: TextPosition, level: ErrorLevel = "error") => {
        problems.push({ text: text, position: position ?? node.position, level: level });
    }

    if (node.tableIdentifier == null || structure == null) return problems;

    let table = findTable(structure, node.tableIdentifier);
    if (table == null) {
        push(AlterTableMessages.TableUnknown(node.tableIdentifier), node.tableIdentifierPosition);
        return problems;
    }

    if (table.type == "view") {
        push(AlterTableMessages.TableIsView(table.name), node.tableIdentifierPosition);
        return problems;
    }

    if (node.actions.length > 1) {
        push(AlterTableMessages.OnlyOneAction(), node.actions[1].position);
        return problems;
    }

    let action = node.actions[0];
    if (action == null) return problems;    // the parser has already reported an error

    if (action.placementPosition != null) push(AlterTableMessages.PlacementNotSupported(), action.placementPosition);
    if (action.cascadePosition != null) push(AlterTableMessages.CascadeNotSupported(), action.cascadePosition);

    let definition = SQLiteTableDefinition.parse(table.name, table.completeSQL);
    if (definition == null) {
        push(AlterTableMessages.StructureNotSupported(table.name), node.tableIdentifierPosition);
        return problems;
    }

    let checkColumn = (column: NameWithPosition): ColumnClause | null => {
        let clause = definition.getColumn(column.name);
        if (clause == null) push(AlterTableMessages.ColumnUnknown(table.name, column.name), column.position);
        return clause;
    }

    let checkNewName = (name: NameWithPosition) => {
        if (isNameInUse(structure, name.name)) push(AlterTableMessages.NameExists(name.name), name.position);
    }

    let checkNewConstraintName = (name: string, position?: TextPosition) => {
        if (getNamedConstraintsAndIndexes(table).some(c => sameName(c.name, name))) {
            push(AlterTableMessages.ConstraintExists(name), position ?? action.position);
        }
    }

    /** @param types data types of the columns of the foreign key */
    let checkForeignKey = (fki: ForeignKeyInfo, types: (SQLType | null)[]) => {
        // the parser has already reported an error
        if (fki.referencesColumns == null || fki.referencesColumns.length > 0 && fki.referencesColumns.length != fki.columns.length) return;

        let referencedTable = findTable(structure, fki.referencesTable);
        if (referencedTable == null || referencedTable.type == "view") {
            push(AlterTableMessages.TableUnknown(fki.referencesTable), fki.referencesPosition);
            return;
        }
        let referencedColumns = getReferencedColumns(fki, referencedTable);
        if (referencedColumns.length == 0) {
            push(CreateTableMessages.ReferencedTableHasNoPrimaryKey(referencedTable.name), fki.referencesPosition);
            return;
        }
        if (referencedColumns.length != fki.columns.length) {
            push(CreateTableMessages.PrimaryKeyColumnCount(referencedTable.name, referencedColumns, fki.columns.length), fki.referencesPosition);
            return;
        }
        let referencedTypes = referencedColumns.map(c => getColumnType(referencedTable, c));
        let unknownColumn = referencedColumns.find((_, i) => referencedTypes[i] == null);
        if (unknownColumn != null) {
            push(AlterTableMessages.ColumnUnknown(referencedTable.name, unknownColumn), fki.referencesPosition);
            return;
        }
        if (!isUnique(referencedTable, referencedColumns)) {
            push(AlterTableMessages.ReferencedColumnsNotUnique(referencedTable.name, referencedColumns), fki.referencesPosition);
        }
        fki.columns.forEach((column, i) => {
            if (typesMatch(types[i], referencedTypes[i])) return;
            push(AlterTableMessages.ForeignKeyTypesDontMatch(column.name, types[i].toString(), referencedTable.name + "." + referencedColumns[i],
                referencedTypes[i].toString()), fki.referencesPosition);
        });
    }

    /** if the type of an existing column changes */
    let checkForeignKeyTypes = (column: NameWithPosition, type: SQLType) => {
        if (type == null) return;
        let check = (otherTable: TableStructure, otherColumn: string) => {
            let otherType = getColumnType(otherTable, otherColumn);
            if (sameName(otherTable.name, table.name) && sameName(otherColumn, column.name) || typesMatch(type, otherType)) return;
            push(AlterTableMessages.ForeignKeyTypesDontMatch(column.name, type.toString(), otherTable.name + "." + otherColumn,
                otherType.toString()), column.position);
        }

        let reference = table.columns.find(c => sameName(c.name, column.name))?.references;
        if (reference != null) check(reference.table, reference.name);
        getReferencingColumns(structure, table, column.name).forEach(r => check(r.table, r.column));
    }

    let primaryKey = definition.getPrimaryKeyColumns();
    let isOnlyPrimaryKeyColumn = (column: string) => primaryKey.length == 1 && sameName(primaryKey[0], column);

    let checkColumnDefinition = (columnDef: CreateTableColumnNode) => {
        let column = columnDef.identifier;
        if (columnDef.isPrimary && primaryKey.length > 0 && !isOnlyPrimaryKeyColumn(column)) {
            push(AlterTableMessages.PrimaryKeyExists(table.name), columnDef.position);
        }
        if (columnDef.isAutoIncrement && !(isIntegerType(columnDef.baseType) && (columnDef.isPrimary || isOnlyPrimaryKeyColumn(column)))) {
            push(AlterTableMessages.AutoincrementOnlyForPrimaryKey(column), columnDef.position);
        }
        if (columnDef.foreignKeyInfo != null) checkForeignKey(columnDef.foreignKeyInfo, [columnDef.baseType]);
    }

    /** if a primary key or an unique constraint is dropped */
    let checkKeyInUse = (constraint: NamedConstraint, position: TextPosition) => {
        if (constraint.kind != "primary" && constraint.kind != "unique") return;
        let users: string[] = [];
        if (!isUnique(table, constraint.columns, constraint)) {
            for (let otherTable of structure.tables) {
                for (let fk of otherTable.foreignKeys) {
                    if (!sameName(fk.referencedTable, table.name)) continue;
                    if (!sameColumns(fk.referencedColumns, constraint.columns)) continue;
                    users.push(otherTable.name + (fk.columns.length == 1 ? "." + fk.columns[0] : `(${fk.columns.join(", ")})`));
                }
            }
        }
        if (users.length > 0) push(AlterTableMessages.KeyInUse(users), position);
    }

    switch (action.kind) {
        case "tableOption":
            push(AlterTableMessages.TableOptionsNotSupported(), action.position);
            break;

        case "renameTable":
            checkNewName(action.newName);
            break;

        case "renameColumn":
            checkColumn(action.column);
            if (definition.getColumn(action.newName.name) != null && !sameName(action.column.name, action.newName.name)) {
                push(AlterTableMessages.ColumnExists(table.name, action.newName.name), action.newName.position);
            }
            break;

        case "addColumn":
            if (definition.getColumn(action.column.name) != null) {
                push(AlterTableMessages.ColumnExists(table.name, action.column.name), action.column.position);
            }
            checkColumnDefinition(action.columnDef);
            break;

        case "dropColumn": {
            let column = checkColumn(action.column);
            if (column == null) break;
            if (definition.columns.length == 1) {
                push(AlterTableMessages.LastColumn(table.name), action.column.position);
                break;
            }
            let users = getUsersOfColumn(structure, table, definition, column);
            if (users.length > 0) push(AlterTableMessages.ColumnInUse(column.name, users), action.column.position);
            break;
        }

        case "setDataType":
        case "modifyColumn": {
            let column = checkColumn(action.column);
            if (column == null) break;
            if (SQLiteTableDefinition.hasAttribute(column, "generated")) {
                push(AlterTableMessages.StructureNotSupported(table.name), action.column.position);
                break;
            }
            checkForeignKeyTypes(action.column, action.columnDef.baseType);

            let isAutoincrement = SQLiteTableDefinition.isAutoincrement(column);
            if (action.kind == "setDataType") {
                if (isAutoincrement && action.columnDef.baseType != null && !isIntegerType(action.columnDef.baseType)) {
                    push(AlterTableMessages.AutoincrementOnlyForPrimaryKey(column.name), action.column.position);
                }
                break;
            }

            checkColumnDefinition(action.columnDef);

            let lostAttributes: string[] = [];
            let columnDef = action.columnDef;
            if (SQLiteTableDefinition.hasAttribute(column, "notNull") && !columnDef.notNull && !columnDef.isPrimary
                && !containsName(primaryKey, column.name)) {
                lostAttributes.push("not null");
            }
            let defaultValue = column.attributes.find(a => a.kind == "default");
            if (defaultValue != null && columnDef.defaultValue == null && !/^default\s+null$/i.test(defaultValue.text)) {
                lostAttributes.push(defaultValue.text);
            }
            if (isAutoincrement && !columnDef.isAutoIncrement) lostAttributes.push("autoincrement");
            if (lostAttributes.length > 0) {
                push(AlterTableMessages.ModifyLosesAttributes(column.name, lostAttributes), action.column.position, "info");
            }
            break;
        }

        case "setDefault": {
            let column = checkColumn(action.column);
            if (column == null) break;
            let value = action.defaultValue.replace(/^'([^]*)'$/, "$1").replace(/''/g, "'");
            if (!defaultValueFits(action.defaultType, value, getColumnType(table, column.name))) {
                push(AlterTableMessages.DefaultDoesntFit(), action.defaultPosition);
            }
            break;
        }

        case "dropDefault":
        case "setNotNull":
            checkColumn(action.column);
            break;

        case "dropNotNull":
            if (checkColumn(action.column) != null && containsName(primaryKey, action.column.name)) {
                push(AlterTableMessages.PrimaryKeyMustBeNotNull(action.column.name), action.column.position);
            }
            break;

        case "addPrimaryKey":
            if (primaryKey.length > 0) push(AlterTableMessages.PrimaryKeyExists(table.name), action.position);
            action.columns.forEach(checkColumn);
            if (action.constraintName != null) checkNewConstraintName(action.constraintName);
            break;

        case "addForeignKey": {
            let fki = action.foreignKeyInfo;
            if (fki.columns.map(checkColumn).every(clause => clause != null)) {
                checkForeignKey(fki, fki.columns.map(c => getColumnType(table, c.name)));
            }
            if (fki.name != null) checkNewConstraintName(fki.name);
            break;
        }

        case "addIndex":
            action.columns.forEach(checkColumn);
            if (action.indexName != null) {
                checkNewConstraintName(action.indexName.name, action.indexName.position);
                checkNewName(action.indexName);
            }
            break;

        case "dropPrimaryKey": {
            let constraint = getNamedConstraintsAndIndexes(table).find(c => c.kind == "primary");
            if (constraint == null) {
                push(AlterTableMessages.NoPrimaryKey(table.name), action.position);
            } else {
                checkDropPrimaryKey(constraint, action.position);
            }
            break;
        }

        case "dropConstraint":
        case "dropForeignKey":
        case "dropIndex": {
            let kinds = droppableKinds[action.kind];
            let constraint = findConstraint(table, action.constraint.name, kinds);
            if (constraint == null) {
                let existing = getNamedConstraintsAndIndexes(table).filter(c => kinds.indexOf(c.kind) >= 0).map(c => c.name);
                push(AlterTableMessages.ConstraintUnknown(table.name, action.constraint.name, existing), action.constraint.position);
            } else if (constraint.kind == "primary") {
                checkDropPrimaryKey(constraint, action.constraint.position);
            } else {
                checkKeyInUse(constraint, action.constraint.position);
            }
            break;
        }

        case "renameIndex": {
            let indexName = action.index.name;
            if (!table.indexes?.some(i => sameName(i.name, indexName))) {
                push(AlterTableMessages.ConstraintUnknown(table.name, indexName, (table.indexes ?? []).map(i => i.name)), action.index.position);
            }
            if (!sameName(indexName, action.newName.name)) checkNewName(action.newName);
            break;
        }
    }

    function checkDropPrimaryKey(constraint: NamedConstraint, position: TextPosition) {
        checkKeyInUse(constraint, position);
        // such tables are organized by their primary key
        if (definition.isWithoutRowId()) push(AlterTableMessages.StructureNotSupported(table.name), position);
    }

    return problems;
}

export const droppableKinds: { [kind: string]: ConstraintKind[] } = {
    "dropConstraint": ["foreign", "unique", "primary", "check"],
    "dropForeignKey": ["foreign"],
    "dropIndex": ["index", "unique"]
}

/**
 * As in MySQL a column can't be dropped if it's part of a foreign key or of a check constraint. (Indexes and primary key are
 * adapted instead.) Views and triggers can only be found by SQLite itself, see AlterTableTranslator.
 */
function getUsersOfColumn(structure: DatabaseStructure, table: TableStructure, definition: SQLiteTableDefinition, column: ColumnClause): string[] {
    let users: string[] = [];

    for (let constraint of definition.getNamedConstraints()) {
        if (constraint.kind == "foreign" && containsName(constraint.columns, column.name)) {
            users.push(AlterTableMessages.UsedByForeignKey(constraint.name));
        }
        // Checks which are part of the column's definition vanish together with the column.
        if (constraint.kind == "check" && constraint.column != column
            && sqlContainsIdentifier((constraint.attribute ?? constraint.tableConstraint).text, column.name)) {
            users.push(AlterTableMessages.UsedByCheck(constraint.name));
        }
    }

    for (let otherColumn of definition.columns) {
        if (otherColumn != column && otherColumn.attributes.some(a => a.kind == "generated" && sqlContainsIdentifier(a.text, column.name))) {
            users.push(AlterTableMessages.UsedByGeneratedColumn(otherColumn.name));
        }
    }

    for (let reference of getReferencingColumns(structure, table, column.name)) {
        let user = AlterTableMessages.UsedByForeignKeyOfTable(reference.table.name);
        if (users.indexOf(user) < 0) users.push(user);
    }

    for (let index of table.indexes ?? []) {
        if (sqlContainsIdentifier(index.rest, column.name)
            || index.columns.some(c => c.name == null && sqlContainsIdentifier(c.text, column.name))) {
            users.push(AlterTableMessages.UsedByIndex(index.name));
        }
    }

    return users;
}
