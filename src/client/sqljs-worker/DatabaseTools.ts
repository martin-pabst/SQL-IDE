import { MainBase } from "../main/MainBase.js";
import { quoteIdentifier } from "../compiler/parser/SQLQuoting.js";
import { IndexDefinition, parseIndex } from "../compiler/parser/SQLiteTableDefinition.js";
import jQuery from "jquery";
import workerUrl from "./sqljsWorker?worker&url";
import { WorkerSim } from "./sqljsWorkerSim.js";
import { DatabaseMessages } from "../main/gui/language/DatabaseMessages.js";

export type DatabaseDumpType = "binaryUncompressed" | "binaryCompressed" | "other";

export type DatabaseDirectoryEntry = {
    name: string,
    description: string,
    filename: string
}

export type QueryResult = {
    columns: string[],
    values: any[][],
    buffer?: Uint8Array<ArrayBuffer>
}

export type QuerySuccessCallback = (results: QueryResult[]) => void;
export type QueryErrorCallback = (error: string) => void;

export type ColumnStructure = {
    name: string;
    table: TableStructure;

    typeLengths?: number[]; // for varchar(5), ...
    completeTypeSQL: string;
    enumValues: string[];   // without quotes

    references?: ColumnStructure;
    referencesRawData?: any[];
    isPrimaryKey: boolean;
    isAutoIncrement: boolean;

    notNull: boolean;
    defaultValue: string;

    dumpValueFunction?: (any) => string
}

export type ForeignKeyStructure = {
    columns: string[];
    referencedTable: string;
    referencedColumns: string[];    // empty if the referenced table is missing or has no primary key
}

export type TableStructure = {
    name: string;
    size: number;
    columns: ColumnStructure[];
    completeSQL: string;
    type: ("table" | "view");
    /** names of the columns in the order of the primary key's definition */
    primaryKey: string[];
    foreignKeys: ForeignKeyStructure[];
    indexes?: IndexDefinition[];    // without those SQLite creates automatically for unique constraints
}

export type DatabaseStructure = {
    tables: TableStructure[]
}


export class DatabaseTool {

    databaseDirectoryEntries: DatabaseDirectoryEntry[] = null;

    worker: Worker;

    queryId: number = 0;

    querySuccessCallbacksMap: Map<number, QuerySuccessCallback> = new Map();
    queryErrorCallbackMap: Map<number, QueryErrorCallback> = new Map();

    databaseStructure: DatabaseStructure;

    constructor(private main: MainBase) {

    }

    initializeWorker(template: Uint8Array, queries: string[], callbackAfterInitializing?: (errors: string[]) => void,
        callbackAfterRetrievingStructure?: () => void) {

        this.main.getWaitOverlay().show(DatabaseMessages.initializing());

        if (this.worker != null) {
            this.worker.terminate();
        }

        let t = performance.now();

        // @ts-ignore
        if (window.jo_doc) {
            // In embedded mode inside iframe the calling domain is different, so web workers are not supported
            // because of browser security policy.
            // Use simulated worker instead.
            //@ts-ignore
            this.worker = new WorkerSim();
        } else {
            // see https://v3.vitejs.dev/guide/features.html#web-workers
            // see https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
            // this.worker = new Worker(new URL("sqljsWorker.ts", import.meta.url), { type: 'module' });

            if(this.worker != null){
                this.worker.terminate();
            }

            this.worker = new Worker(workerUrl, { type: 'module' });
        }
        let that = this;

        let errors: string[] = [];

        this.worker.onmessage = () => {
            // console.log("Database opened (" + (performance.now() - t)/1000 + " s)");
            that.worker.onmessage = event => {

                // console.log(event.data);

                let id = event.data.id;
                if (event.data.error == null) {
                    let querySuccessCallback = that.querySuccessCallbacksMap.get(id);
                    if (querySuccessCallback != null) {
                        querySuccessCallback(event.data.results);
                    }
                } else {
                    let queryErrorCallback = that.queryErrorCallbackMap.get(id);
                    if (queryErrorCallback != null) {
                        queryErrorCallback(event.data.error);
                    }
                }

                // if(event.data.buffer){
                //     console.log(event.data.buffer);
                // }


                this.queryErrorCallbackMap.delete(id);
                this.querySuccessCallbacksMap.delete(id);

            };

            if (queries == null) queries = [];
            queries = queries.slice();
            queries.unshift("PRAGMA foreign_keys = OFF;")
            queries.push("PRAGMA foreign_keys = ON;")
            let queryCount = queries.length;

            let execQuery = () => {
                if (queries.length > 0) {
                    this.main.getWaitOverlay().setProgress(`${Math.round((1 - queries.length / queryCount) * 100) + " %"}`)
                    let query = queries.shift();
                    that.executeQuery(query, (result) => {
                        execQuery();
                    }, (error) => {
                        errors.push("Error while setting up database: " + error + ", query: " + query);
                        console.log({ "error": "Error while setting up database: " + error, "query": query });
                        console.log()
                        execQuery();
                    })
                } else {
                    if (callbackAfterInitializing != null) callbackAfterInitializing(errors);
                    that.retrieveDatabaseStructure(() => {
                        // console.log("Database structure retrieved (" + (performance.now() - t)/1000 + " s)");
                        if (callbackAfterRetrievingStructure) callbackAfterRetrievingStructure();
                        this.main.getWaitOverlay().hide();

                    });
                }
            }

            execQuery();

            // that.executeQuery(sql, (result) => {
            //     // console.log("Template written (" + (performance.now() - t)/1000 + " s)");

            //     if (callbackAfterInitializing != null) callbackAfterInitializing();
            //     that.retrieveDatabaseStructure(() => {
            //         // console.log("Database structure retrieved (" + (performance.now() - t)/1000 + " s)");
            //         if (callbackAfterRetrievingStructure) callbackAfterRetrievingStructure();
            //         jQuery('#bitteWarten').css('display', 'none');

            //     });
            //     // that.executeQuery("select * from test", (results: QueryResult[]) => {console.log(results)}, (error) => {console.log("Error:" + error)});
            // },
            //     (error) => {
            //         console.log("Error while setting up database: " + error);
            //     });

            // that.worker.postMessage({
            //     action: "export"
            // })

        };

        this.worker.onerror = (e) => {
            errors.push("Worker error: " + e.error);
            console.log("Worker error: " + e.error);
        }

        this.worker.postMessage({
            id: that.queryId++,
            action: "open",
            buffer: template, /*Optional. An ArrayBuffer representing an SQLite Database file*/
        });

    }

    executeQuery(query: string, successCallback: QuerySuccessCallback, errorCallback: QueryErrorCallback) {

        let id = this.queryId++;

        this.querySuccessCallbacksMap.set(id, successCallback);
        this.queryErrorCallbackMap.set(id, errorCallback);

        this.worker.postMessage({
            id: id,
            action: "exec",
            sql: query,
            params: {}
        });

    }

    export(successCallback: (buffer: Uint8Array<ArrayBuffer>) => void, errorCallback: QueryErrorCallback) {

        let id = this.queryId++;

        this.querySuccessCallbacksMap.set(id, (results) => { successCallback(results[0].buffer) });
        this.queryErrorCallbackMap.set(id, errorCallback);

        this.worker.postMessage({
            id: id,
            action: "export",
            params: {}
        });

    }



    getDirectoryEntries(callback: (entries: DatabaseDirectoryEntry[]) => void) {
        if (this.databaseDirectoryEntries != null) {
            callback(this.databaseDirectoryEntries);
        } else {
            jQuery.getJSON("assets/databases/directory.json", function (entries: DatabaseDirectoryEntry[]) {
                callback(entries);
            });
        }
    }

    retrieveDatabaseStructure(callback: (dbStructure: DatabaseStructure) => void) {

        /*
            @see https://stackoverflow.com/questions/6460671/sqlite-schema-information-metadata
        */
        let sql = `SELECT name, sql, type FROM sqlite_master WHERE type='table' or type='view';
SELECT name, sql, tbl_name as indexed_table FROM sqlite_master WHERE type='index' and sql is not null;`
        let that = this;

        this.executeQuery(sql, (results) => {
            // results without rows are omitted
            let result = results.filter(r => r.columns[2] == "type");
            let indexes = results.find(r => r.columns[2] == "indexed_table")?.values ?? [];

            let structureQueries: string[] = [];
            let values = result[0]?.values;
            let types: ("table" | "view")[] = values?.map(value => value[2]);

            values?.forEach(value => {
                let table = quoteIdentifier(value[0]);
                structureQueries.push(`PRAGMA table_info(${table});\nPRAGMA foreign_key_list(${table});\nselect count(*) from ${table};\n\n`);
            })

            if (structureQueries.length > 0) {
                this.executeStructureQueries(structureQueries, (result1) => {
                    // console.log("DB structure: ");
                    // console.log(result1);

                    that.databaseStructure = that.parseDatabaseStructure(result, result1, types)

                    for (let table of that.databaseStructure.tables) {
                        table.indexes = indexes.filter(index => index[2].toLowerCase() == table.name.toLowerCase())
                            .map(index => parseIndex(index[0], index[1]));
                    }

                    callback(that.databaseStructure);

                }, (error) => {
                    console.log(error);
                    that.databaseStructure = { tables: [] };
                    callback(that.databaseStructure);
                });
            } else {
                that.databaseStructure = { tables: [] };
                callback(that.databaseStructure);
            }

        }, (error) => {
            console.log(error);
            alert(DatabaseMessages.errorRetrievingStructure(error));
            that.databaseStructure = { tables: [] };
            callback(that.databaseStructure);
        });


    }

    /**
     * If a view is erroneous (e.g. because its table has been dropped), then it's treated as a view without columns.
     */
    private executeStructureQueries(queries: string[], successCallback: QuerySuccessCallback, errorCallback: QueryErrorCallback) {
        this.executeQuery(queries.join(""), successCallback, (error) => {
            if (queries.length == 1) {
                console.log(error);
                successCallback([{ columns: ["cid"], values: [] }, { columns: ["count(*)"], values: [[0]] }]);
                return;
            }

            // find the erroneous view
            let middle = Math.floor(queries.length / 2);
            this.executeStructureQueries(queries.slice(0, middle), (results1) => {
                this.executeStructureQueries(queries.slice(middle), (results2) => {
                    successCallback(results1.concat(results2));
                }, errorCallback);
            }, errorCallback);
        });
    }

    parseDatabaseStructure(tables: QueryResult[], columns: QueryResult[], types: ("table" | "view")[]): DatabaseStructure {
        this.databaseStructure = {
            tables: []
        };

        let tableNameToStructureMap: Map<string, TableStructure> = new Map();

        let index = 0;
        for (let i = 0; i < tables[0].values.length; i++) {
            let tableName = tables[0].values[i][0];
            let tableSQL = <string>tables[0].values[i][1];

            let tableStructure: TableStructure = {
                name: tableName,
                size: 0,
                completeSQL: tableSQL,
                columns: [],
                primaryKey: [],
                foreignKeys: [],
                type: types[i]
            }

            tableNameToStructureMap.set(tableName.toLocaleLowerCase(), tableStructure);

            this.databaseStructure.tables.push(tableStructure);

            let columnArray = columns[index].values;
            let foreignKeyList: any[][] = null;
            if (columns.length > index + 1 && columns[index + 1].columns[0] == "id") {
                foreignKeyList = columns[index + 1].values;
                index++;
            }
            index++;
            let size: number = columns[index].values[0][0];
            index++;

            tableStructure.size = size;
            // last column of pragma table_info: position within the primary key (beginning with 1) or 0
            tableStructure.primaryKey = columnArray.filter(c => c[5] != 0).sort((a, b) => a[5] - b[5]).map(c => c[1]);
            tableStructure.foreignKeys = this.parseForeignKeys(foreignKeyList ?? []);

            columnArray.forEach(columnArray1 => {
                let cid: number = columnArray1[0];
                let name: string = columnArray1[1];
                let type: string = columnArray1[2];
                let notNull: boolean = columnArray1[3] == 1;
                let dflt_value: string = columnArray1[4];
                let isPrimaryKey: boolean = columnArray1[5] != 0;

                let enumValues: string[] = [];

                if (type.indexOf("Enum") >= 0) {
                    enumValues = this.parseEnumValues(tableSQL, name, type);
                }

                let columnStructure: ColumnStructure = {
                    name: name,
                    isPrimaryKey: isPrimaryKey,
                    isAutoIncrement: isPrimaryKey && tableSQL.toLowerCase().indexOf("autoincrement") >= 0,
                    completeTypeSQL: type,
                    enumValues: enumValues,
                    table: tableStructure,
                    typeLengths: [],
                    defaultValue: dflt_value,
                    notNull: notNull
                }
                /*
                    columns: (8) ["id", "seq", "table", "from", "to", "on_update", "on_delete", "match"]
                    values: Array(1)
                    0: (8) [0, 0, "land", "LNR", "lnr", "NO ACTION", "NO ACTION", "NONE"]
                */

                if (foreignKeyList != null) {
                    let fkInfo: any[] = foreignKeyList.find(foreignKeyInfo => foreignKeyInfo[3].toLocaleLowerCase() == name.toLocaleLowerCase());
                    if (fkInfo != null) {
                        columnStructure.referencesRawData = fkInfo;
                    }
                }

                tableStructure.columns.push(columnStructure);

            });

        }

        for (let ts of this.databaseStructure.tables) {
            // "references p" without columns refers to the primary key of p
            for (let fk of ts.foreignKeys) {
                if (fk.referencedColumns.length > 0) continue;
                fk.referencedColumns = tableNameToStructureMap.get(fk.referencedTable.toLocaleLowerCase())?.primaryKey.slice() ?? [];
            }

            for (let cs of ts.columns) {
                if (cs.referencesRawData != null) {
                    let table = tableNameToStructureMap.get(cs.referencesRawData[2]?.toLocaleLowerCase());
                    // SQlite doesn't remove foreign key references to columns of a dropped table
                    if (table == null) continue;
                    let columnName: string = cs.referencesRawData[4] ?? table.primaryKey[cs.referencesRawData[1]];
                    let column = table.columns.find(c => c.name.toLocaleLowerCase() == columnName?.toLocaleLowerCase());
                    cs.references = column;
                }
            }
        }

        // console.log(this.databaseStructure);

        return this.databaseStructure;

    }

    /** Reads the values (without quotes) from the check constraint made by SQLTextEnumType or SQLNumberEnumType. */
    private parseEnumValues(tableSQL: string, column: string, type: string): string[] {
        let identifier = quoteIdentifier(column).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        // non-greedy, as columns added with alter table may follow on the same line
        let match = tableSQL.match(new RegExp(`${identifier} ${type}.*? check\\(${identifier} in \\(`));
        if (match == null) return [];

        let values: string[] = [];
        let regEx = /\s*(?:'((?:[^']|'')*)'|([^',()]+))\s*(,|\))/y;
        regEx.lastIndex = match.index + match[0].length;
        let valueMatch: RegExpExecArray;
        while ((valueMatch = regEx.exec(tableSQL)) != null) {
            values.push(valueMatch[1]?.replace(/''/g, "'") ?? valueMatch[2].trim());
            if (valueMatch[3] == ")") break;
        }
        return values;
    }

    /**
     * @param foreignKeyList result of PRAGMA foreign_key_list: one row for each column, the rows of a foreign key have
     * the same id. Columns: ["id", "seq", "table", "from", "to", "on_update", "on_delete", "match"]
     */
    private parseForeignKeys(foreignKeyList: any[][]): ForeignKeyStructure[] {
        let foreignKeys: Map<number, ForeignKeyStructure> = new Map();
        let rows = foreignKeyList.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        for (let [id, , table, from, to] of rows) {
            let foreignKey = foreignKeys.get(id);
            if (foreignKey == null) {
                foreignKey = { columns: [], referencedTable: table, referencedColumns: [] };
                foreignKeys.set(id, foreignKey);
            }
            foreignKey.columns.push(from);
            if (to != null) foreignKey.referencedColumns.push(to);
        }
        // SQLite lists the foreign keys in reverse order of their definition
        return [...foreignKeys.values()].reverse();
    }

    static getDumpType(dump: Uint8Array): DatabaseDumpType {

        let sqliteMagicBytes: number[] = [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65];
        let zlibMagicByte: number = 0x78;

        let found: boolean = true;
        for (let i = 0; i < sqliteMagicBytes.length; i++) {
            if (sqliteMagicBytes[i] != dump[i]) {
                found = false;
                break;
            }
        }
        if (found) return "binaryUncompressed";

        if (dump[0] == zlibMagicByte) return "binaryCompressed";

        return "other";

    }


}