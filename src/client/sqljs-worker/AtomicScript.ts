/**
 * Some alter table statements are translated into a script with several statements (see AlterTableTranslator). Such a
 * script is stored and executed like a single statement, so either everything or nothing of it must take effect.
 * It is marked by its first line:
 *
 *    /*SQL-IDE:atomic {"table":"person","columns":["id","name"]}*\/
 *    /*<original statement>*\/
 *    create table ...; insert into ...; drop table ...; ...
 *
 * The worker executes it with executeAtomic, no matter if the user has just written the statement, if it comes from
 * another user or if the database is rebuilt from the stored statements. Stored scripts are executed for years, so changes
 * of the format have to be backwards compatible!
 */

const AtomicPraefix = "/*SQL-IDE:atomic ";

/** Single statement that SQLite can execute without a script. Only the write history needs its original text. */
const TranslatedPraefix = "/*SQL-IDE:translated*/";

/** Script for queries which need to change the database temporarily. All changes are rolled back. */
const ProbePraefix = "/*SQL-IDE:probe*/";

export const TableChangedError = "SQL-IDE:table-changed ";
export const ForeignKeyError = "SQL-IDE:foreign-key ";

type AtomicScriptHeader = {
    table: string,
    columns: string[]   // when the script was made
}

export function makeAtomicScript(header: AtomicScriptHeader, originalStatement: string, statements: string[]): string {
    return AtomicPraefix + JSON.stringify(header).replace(/\*\//g, "*\\/") + "*/\n"
        + makeComment(originalStatement) + "\n"
        + statements.join("\n");
}

export function makeTranslatedStatement(originalStatement: string, statement: string): string {
    return TranslatedPraefix + "\n" + makeComment(originalStatement) + "\n" + statement;
}

function makeComment(statement: string): string {
    return "/*" + statement.trim().replace(/\*\//g, "* /") + "*/";
}

export function makeProbeScript(statements: string[]): string {
    return ProbePraefix + "\n" + statements.join("\n");
}

/** Returns the statement written by the user, if the given one contains it. Otherwise returns the given statement. */
export function getOriginalStatement(statement: string): string {
    if (!statement.startsWith(AtomicPraefix) && !statement.startsWith(TranslatedPraefix)) return statement;
    let from = statement.indexOf("*/\n/*") + "*/\n/*".length;
    return statement.substring(from, statement.indexOf("*/", from));
}

/** Used by worker and WorkerSim instead of db.exec */
export function executeSQL(db: any, sql: string, params: any, config: any): any[] {
    if (sql.startsWith(AtomicPraefix)) return executeAtomic(db, sql);

    if (sql.startsWith(ProbePraefix)) {
        try {
            db.exec("begin");
            return db.exec(sql);
        } finally {
            rollback(db);
        }
    }

    return db.exec(sql, params, config);
}

function executeAtomic(db: any, sql: string): any[] {
    let query = (statement: string): any[][] => db.exec(statement)[0]?.values ?? [];

    let header: AtomicScriptHeader = JSON.parse(sql.substring(AtomicPraefix.length, sql.indexOf("*/")));

    // With foreign_keys = on dropping a table deletes all records which refer to it by a foreign key with "on delete cascade".
    // The pragma has no effect inside of transactions and it must have the same value afterwards (it's off while the database
    // is rebuilt), so it can't be part of the script.
    let foreignKeys = query("pragma foreign_keys")[0][0];
    db.exec("pragma foreign_keys = off");

    try {
        let violationsBefore: Map<string, number> = null;
        try {
            violationsBefore = countForeignKeyViolations(query);
        } catch (e) {
            // foreign key mismatch: the database already contains an erroneous foreign key, so it isn't possible to check
        }

        db.exec("begin");

        // If someone has added a column at the same time, the script would remove it.
        let columns = query(`pragma table_info("${header.table.replace(/"/g, '""')}")`).map(row => row[1]);
        if (JSON.stringify(columns).toLowerCase() != JSON.stringify(header.columns).toLowerCase()) {
            throw new Error(TableChangedError + JSON.stringify([header.table]));
        }

        let results = db.exec(sql);

        if (violationsBefore != null) {
            countForeignKeyViolations(query).forEach((count, tables) => {
                if (count > (violationsBefore.get(tables) ?? 0)) throw new Error(ForeignKeyError + tables);
            });
        }

        db.exec("commit");
        return results;
    } catch (error) {
        rollback(db);
        throw error;
    } finally {
        db.exec("pragma legacy_alter_table = off");
        db.exec("pragma foreign_keys = " + (foreignKeys == 1 ? "on" : "off"));
    }
}

function rollback(db: any) {
    try {
        db.exec("rollback");
    } catch (e) {
        // there is no transaction any more
    }
}

/** Key: [table, referenced table] as JSON */
function countForeignKeyViolations(query: (statement: string) => any[][]): Map<string, number> {
    let counts: Map<string, number> = new Map();
    for (let row of query("pragma foreign_key_check")) {
        let tables = JSON.stringify([row[0], row[2]]);
        counts.set(tables, (counts.get(tables) ?? 0) + 1);
    }
    return counts;
}
