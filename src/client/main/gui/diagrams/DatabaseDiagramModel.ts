import { Column, Table } from "../../../compiler/parser/SQLTable.js";
import { containsName, sameName, SQLiteTableDefinition } from "../../../compiler/parser/SQLiteTableDefinition.js";
import type { DatabaseStructure, ForeignKeyStructure, TableStructure } from "../../../sqljs-worker/DatabaseTools.js";

/**
 * What the database diagram shows: boxes for tables and relations between them. It is derived from the foreign keys
 * of the database and knows nothing about positions and rendering.
 */

export type DiagramColumn = {
    name: string,
    type: string,
    isPrimaryKey: boolean,
    isForeignKey: boolean
}

export type DiagramTable = {
    name: string,
    columns: DiagramColumn[],
    /** needed to show the table's content */
    table: Table,
    /** The box of a link table is not connected by foreign key lines but hangs on the n:m line it stands for. */
    isLinkTable: boolean
}

export type OneToManyRelation = {
    type: "1:n",
    /** table with the foreign key */
    source: DiagramTable,
    /** referenced table */
    dest: DiagramTable,
    /** "1" if the foreign key is unique */
    sourceCardinality: "1" | "n",
    description: string
}

export type ManyToManyRelation = {
    type: "n:m",
    source: DiagramTable,
    dest: DiagramTable,
    linkTable: DiagramTable,
    /** true if the link table contains further columns, so it has a box */
    withBox: boolean,
    description: string
}

export type DiagramRelation = OneToManyRelation | ManyToManyRelation;

export type DatabaseDiagramModel = {
    /** all tables that have a box */
    tables: DiagramTable[],
    relations: DiagramRelation[]
}

/** Foreign key that references an existing table */
type ResolvedForeignKey = { foreignKey: ForeignKeyStructure, dest: DiagramTable };

export function buildDatabaseDiagramModel(databaseStructure: DatabaseStructure | undefined): DatabaseDiagramModel {

    let structures = (databaseStructure?.tables ?? []).filter(t => t.type == "table" && !/^sqlite_/i.test(t.name));

    let diagramTables = Table.fromTableStructureList(structures).map((table, i) => makeDiagramTable(table, structures[i]));
    let foreignKeys = structures.map(structure => resolveForeignKeys(structure, diagramTables));

    let tables: DiagramTable[] = [];
    let relations: DiagramRelation[] = [];

    structures.forEach((structure, i) => {
        let table = diagramTables[i];
        let keys = foreignKeys[i];
        let isReferenced = foreignKeys.some(list => list.some(key => key.dest == table));

        if (!isReferenced && isLinkTable(structure, keys)) {
            table.isLinkTable = true;
            let withBox = hasOwnData(table);
            if (withBox) tables.push(table);
            relations.push({
                type: "n:m", source: keys[0].dest, dest: keys[1].dest, linkTable: table, withBox: withBox,
                description: keys.map(key => describe(structure, key)).join("\n")
            });
            return;
        }

        tables.push(table);
        for (let key of keys) {
            relations.push({
                type: "1:n", source: table, dest: key.dest,
                sourceCardinality: isUnique(structure, key.foreignKey.columns) ? "1" : "n",
                description: describe(structure, key)
            });
        }
    });

    return { tables, relations };
}

function makeDiagramTable(table: Table, structure: TableStructure): DiagramTable {
    let foreignKeyColumns = structure.foreignKeys.flatMap(key => key.columns);
    return {
        name: table.identifier,
        table: table,
        isLinkTable: false,
        columns: table.columns.map((column: Column) => ({
            name: column.identifier,
            type: column.type?.toString() ?? "",
            isPrimaryKey: column.isPrimaryKey,
            isForeignKey: containsName(foreignKeyColumns, column.identifier)
        }))
    };
}

function resolveForeignKeys(structure: TableStructure, tables: DiagramTable[]): ResolvedForeignKey[] {
    let keys: ResolvedForeignKey[] = [];
    let found: Set<string> = new Set();
    for (let foreignKey of structure.foreignKeys) {
        // SQLite keeps foreign keys that reference a dropped table
        let dest = tables.find(t => sameName(t.name, foreignKey.referencedTable));
        // the same foreign key may be defined twice (at the column and at the end of the create table statement)
        let id = JSON.stringify([foreignKey.referencedTable, foreignKey.columns]).toLowerCase();
        if (dest == null || found.has(id)) continue;
        found.add(id);
        keys.push({ foreignKey, dest });
    }
    return keys;
}

/**
 * A link table contains exactly two foreign keys, all its other columns don't belong to a foreign key. If one of the
 * foreign keys is unique, then the table doesn't stand for an n:m relation.
 */
function isLinkTable(structure: TableStructure, keys: ResolvedForeignKey[]): boolean {
    if (keys.length != 2) return false;
    let [columns1, columns2] = keys.map(key => key.foreignKey.columns);
    if (columns1.some(c => containsName(columns2, c))) return false;
    // foreign keys that reference missing tables
    if (structure.foreignKeys.some(key => key.columns.some(c => !containsName(columns1, c) && !containsName(columns2, c)))) return false;
    return !isUnique(structure, columns1) && !isUnique(structure, columns2);
}

/** Does the link table contain more than its foreign keys and an artificial primary key? */
function hasOwnData(table: DiagramTable): boolean {
    let ownColumns = table.columns.filter(c => !c.isForeignKey);
    let isArtificialPrimaryKey = (column: DiagramColumn) => column.isPrimaryKey && /int/i.test(column.type)
        && table.columns.filter(c => c.isPrimaryKey).length == 1;
    return ownColumns.some(c => !isArtificialPrimaryKey(c));
}

/** Can there be only one record with the same values in the given columns? */
function isUnique(structure: TableStructure, columns: string[]): boolean {
    let definition = SQLiteTableDefinition.parse(structure.name, structure.completeSQL);
    let uniqueColumnSets: string[][] = [
        structure.columns.filter(c => c.isPrimaryKey).map(c => c.name),
        ...(definition?.getNamedConstraints() ?? []).filter(c => c.kind == "unique").map(c => c.columns),
        // partial indexes and indexes on expressions don't make the columns unique
        ...(structure.indexes ?? []).filter(index => index.unique && index.rest == "" && index.columns.every(c => c.name != null))
            .map(index => index.columns.map(c => c.name))
    ];
    return uniqueColumnSets.some(set => set.length > 0 && set.every(c => containsName(columns, c)));
}

function describe(structure: TableStructure, key: ResolvedForeignKey): string {
    let columnList = (columns: string[]) => columns.length == 1 ? "." + columns[0] : "(" + columns.join(", ") + ")";
    let referencedColumns = key.foreignKey.referencedColumns;
    if (referencedColumns.length == 0) referencedColumns = key.dest.columns.filter(c => c.isPrimaryKey).map(c => c.name);
    return structure.name + columnList(key.foreignKey.columns) + " \u2192 " + key.dest.name + columnList(referencedColumns);
}
