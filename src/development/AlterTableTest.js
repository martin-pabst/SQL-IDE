// Regression test for alter table: executes statements in the same way as the SQL-IDE does (lexer, parser, checks, translation,
// execution in the worker) but with Node.js instead of the browser. After each statement the database is rebuilt from the
// stored statements and compared with the original one.
//
// Usage (from the repository root):
//   node src/development/AlterTableTest.js

import { createServer } from 'vite';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = process.cwd();

// GUI modules can't be loaded by Node.js and aren't needed here
const stubPlugin = {
    name: 'stub', enforce: 'pre',
    resolveId(id) {
        if (['monaco-editor', 'jquery'].includes(id) || id.includes('?worker') || id.includes('.wasm') || id.endsWith('.css') || id.includes('HtmlTools')) return '\0stub';
    },
    load(id) {
        if (id == '\0stub') return `const p = new Proxy(function(){}, { get: (t, k) => k == "then" ? undefined : p, apply: () => p, construct: () => p });
            export default p; export const openContextMenu = p, copyTextToClipboard = p, downloadFile = p;`;
    }
}

globalThis.window ??= globalThis;
globalThis.self ??= globalThis;

const server = await createServer({
    root, configFile: false, appType: 'custom', logLevel: 'error', plugins: [stubPlugin],
    server: { middlewareMode: true, ws: false, hmr: false }, ssr: { noExternal: ['monaco-editor', 'jquery'] }, optimizeDeps: { noDiscovery: true }
});

const load = (file) => server.ssrLoadModule('/src/client/' + file);
const { Lexer } = await load('compiler/lexer/Lexer.ts');
const { TokenType } = await load('compiler/lexer/Token.ts');
const { Parser } = await load('compiler/parser/Parser.ts');
const { Module } = await load('compiler/parser/Module.ts');
const { SymbolResolver } = await load('compiler/parser/SymbolResolver.ts');
const { StatementCleaner } = await load('compiler/parser/StatementCleaner.ts');
const { translateQuery } = await load('compiler/parser/StatementTranslator.ts');
const { AlterTableTranslator, translateAlterTableError } = await load('compiler/parser/AlterTableTranslator.ts');
const { DatabaseTool } = await load('sqljs-worker/DatabaseTools.ts');
const { executeSQL, getOriginalStatement } = await load('sqljs-worker/AtomicScript.ts');
const { createDb } = await load('sqljs-worker/sqljsWorkerTools.ts');

const sqlJsFolder = path.dirname(require.resolve('sql.js/dist/sql-wasm.js'));
const SQL = await require('sql.js/dist/sql-wasm.js')({ locateFile: file => path.join(sqlJsFolder, file) });

class TestDatabase {

    storedStatements = [];
    lastErrors = [];
    lastInfos = [];
    lastWarnings = [];

    constructor(template) {
        this.template = template;
        this.db = createDb(SQL, template);
        this.db.exec("pragma foreign_keys = on");
        this.databaseTool = new DatabaseTool(null);
        this.databaseTool.executeQuery = (sql, success, error) => {
            let results;
            try {
                results = executeSQL(this.db, sql, {}, {});
            } catch (e) {
                error(e.message);
                return;
            }
            success(results);
        };
    }

    /** Executes SQL as written by the user. Returns the first error (of compiler or database) or null. */
    async run(sql) {
        await new Promise(resolve => this.databaseTool.retrieveDatabaseStructure(resolve));

        let main = { getDatabaseTool: () => this.databaseTool, getSettings: () => ({ getValue: () => null }), getSemicolonAngel: () => ({ register() { } }) };
        let module = new Module(null, main);
        module.main = main;
        module.clear();
        let lexed = new Lexer().lex(sql);
        module.errors[0] = lexed.errors;
        module.tokenList = lexed.tokens;
        new Parser().parse(module);
        new SymbolResolver(this.databaseTool, main.getSettings()).start(module);

        this.lastErrors = module.errors.flat().filter(e => e.level == "error").map(e => e.text);
        this.lastInfos = module.errors.flat().filter(e => e.level == "info").map(e => e.text);
        this.lastWarnings = module.errors.flat().filter(e => e.level == "warning").map(e => e.text);
        let firstError = null;
        this.result = null;

        let lines = sql.split("\n");
        let offset = (p) => lines.slice(0, p.line - 1).reduce((sum, line) => sum + line.length + 1, 0) + p.column - 1;

        for (let statement of module.sqlStatements) {
            statement.sql = sql.substring(offset(statement.from), offset(statement.to));
            try {
                if (statement.ast.type == TokenType.keywordSelect) {
                    this.result = this.db.exec(translateQuery(statement))[0]?.values ?? [];
                } else {
                    let cleaned = statement.ast.type == TokenType.keywordAlter
                        ? await new AlterTableTranslator(this.databaseTool).translate(statement.ast, statement.sql)
                        : new StatementCleaner().clean(statement);
                    executeSQL(this.db, cleaned, {}, {});
                    this.storedStatements.push(cleaned);
                }
            } catch (e) {
                firstError ??= translateAlterTableError(e.message);
            }
        }
        return firstError ?? this.lastErrors[0] ?? null;
    }

    query(sql) {
        return JSON.stringify(this.db.exec(sql)[0]?.values ?? []);
    }

    getContent(db = this.db) {
        let objects = db.exec("select type, name, tbl_name, sql from sqlite_master order by 1, 2")[0]?.values ?? [];
        return JSON.stringify([objects, objects.filter(o => o[0] == "table").map(o => db.exec(`select * from "${o[1]}"`)[0]?.values)]);
    }

    /** Rebuilds the database as DatabaseTool.initializeWorker does and compares it with this one. */
    checkReplay() {
        let db = createDb(SQL, this.template);
        db.exec("pragma foreign_keys = off");
        for (let statement of this.storedStatements) executeSQL(db, statement, {}, {});
        let foreignKeys = db.exec("pragma foreign_keys")[0].values[0][0];
        if (foreignKeys != 0) throw new Error("foreign_keys has been switched on during replay");
        if (this.getContent(db) != this.getContent()) throw new Error("Replay leads to a different database");
        db.close();
    }
}

let passed = 0;
let failed = 0;

function check(name, condition, details = "") {
    if (condition) {
        passed++;
    } else {
        failed++;
        console.log(`FAILED: ${name}\n    ${details}`);
    }
}

const setup = `
create table klasse(id int primary key, name varchar(10));
create table person(id int primary key autoincrement, name varchar(20) not null default 'x', alter varchar(5), groesse double,
    klasse_id int references klasse(id), geburt date, aktiv boolean, art enum('a','b'), constraint u_name unique(name, klasse_id));
create table note(id int primary key, person_id int references person(id) on delete cascade, wert int);
create view v_alter as select name, alter from person;
create view v_person as select * from person;
insert into klasse values (1, '9a'), (2, '9b');
insert into person(name, alter, groesse, klasse_id, geburt, aktiv, art) values
    ('Eva', '12', 1.5, 1, '2010-02-03', true, 'a'), ('Udo', '13', 2.0, 1, null, false, 'b'), ('Max', null, null, null, null, null, null), ('Weg', null, null, null, null, null, null);
insert into note values (1, 1, 3), (2, 2, 4);
delete from person where name = 'Weg';
`;

async function makeDatabase(additionalSetup = []) {
    if (typeof additionalSetup == "string") additionalSetup = [additionalSetup];
    let database = new TestDatabase();
    let error = await database.run(setup);
    // compiler errors are expected, because the tables don't exist yet while the statements are compiled
    if (database.storedStatements.length != 9) throw new Error("Setup failed: " + error);
    database.db.exec("create index i_name on person(name); create index i_two on person(groesse, geburt);");
    let template = database.db.export();
    database = new TestDatabase(template);
    for (let sql of additionalSetup) {
        error = await database.run(sql);
        if (error != null) throw new Error("Setup failed: " + error + " in " + sql);
    }
    return database;
}

/** Statement has to succeed and query has to return the expected values. Records of note must be preserved in every case. */
async function succeeds(statement, query, expected, additionalSetup) {
    let database = await makeDatabase(additionalSetup);
    let notes = database.query("select id, person_id from note");
    let error;
    try {
        error = await database.run(statement);
        let actual = query == null ? "" : database.query(query);
        check(statement, error == null, error);
        if (query != null) check(statement, actual == JSON.stringify(expected), `${query}\n    expected: ${JSON.stringify(expected)}\n    actual:   ${actual}`);
        check(statement + " (note)", database.query("select id, person_id from note") == notes, database.query("select * from note"));
        check(statement + " (foreign keys on)", database.query("pragma foreign_keys") == "[[1]]");
        check(statement + " (integrity)", database.query("pragma integrity_check") == '[["ok"]]' && database.query("pragma foreign_key_check") == "[]",
            database.query("pragma integrity_check") + database.query("pragma foreign_key_check"));
        database.checkReplay();
        if (/^\s*alter/i.test(statement)) {
            let original = getOriginalStatement(database.storedStatements[database.storedStatements.length - 1]);
            check(statement + " (history)", original.replace(/;$/, "") == statement.replace(/;$/, "").replace(/\*\//g, "* /"), original);
        }
    } catch (e) {
        check(statement, false, (error ?? "") + " " + e.stack);
    }
    return database;
}

/** Statement has to fail with an error containing the given text. The database must stay as it is. */
async function fails(statement, expectedError, additionalSetup) {
    let database = await makeDatabase(additionalSetup);
    let content = database.getContent();
    let error = await database.run(statement);
    check(statement, error != null && error.includes(expectedError), `expected error: ${expectedError}\n    actual:         ${error}`);
    check(statement + " (unchanged)", database.getContent() == content);
    // no transaction may be open
    check(statement + " (next statement)", await database.run("insert into klasse values (99, 'x')") == null);
}

const typeOf = (column) => `select type, "notnull", dflt_value, pk from pragma_table_info('person') where name = '${column}'`;

// "alter" as identifier

for (let sql of ["select id, alter from person where alter is not null order by alter", "select id,\nalter from person where alter is not null",
    "select p.alter from person p", "select alter as alter from person", "select max(length(alter)) from person", "select alter, count(*) from person group by alter",
    "select `alter` from person", "select name from person where\nalter = '12'", "select 'alter' from person -- alter\n", "update person set alter = '5' where alter = '12'",
    "delete from note where person_id in (select id from person where alter = '99')", "insert into person(name, alter) values ('Neu', '7')",
    "create view v2 as select alter from person", "insert into klasse select 7, alter from person where alter = '12'"]) {
    let database = await makeDatabase();
    let error = await database.run(sql);
    check(sql, error == null, error);
}
{
    let database = await makeDatabase();
    await database.run("select alter from person where alter = '12'");
    check("select alter", JSON.stringify(database.result) == '[["12"]]', JSON.stringify(database.result));
    await database.run("select alter from klasse");
    check("select alter (unknown column)", database.result == null, "alter must not be interpreted as string constant");
}

await succeeds("alter table person rename column alter to jahre;", "select jahre from v_alter", [["12"], ["13"], [null]]);
await succeeds("alter table person alter alter set default '6';", typeOf("alter"), [["varchar(5)", 0, "'6'", 0]]);
await succeeds("alter table person\n  alter column alter set data type int;", "select alter1 from (select \"alter\" as alter1 from person)", [[12], [13], [null]]);
await succeeds("ALTER   TABLE klasse ADD alter int;", "select name from pragma_table_info('klasse')", [["id"], ["name"], ["alter"]]);
await succeeds("alter table alter add x int;", "select name from pragma_table_info('alter')", [["id"], ["x"]], "create table alter(id int primary key);");
await succeeds("alter table alter rename to person2;", "select name from sqlite_master where name = 'person2'", [["person2"]], "create table alter(id int primary key);");
await succeeds("alter /* comment */ table klasse add column type int;", "select name from pragma_table_info('klasse')", [["id"], ["name"], ["type"]]);

// Data types

await succeeds("alter table person alter column alter set data type int;", "select \"alter\", typeof(\"alter\") from person", [[12, "integer"], [13, "integer"], [null, "null"]]);
await succeeds("alter table person alter alter type int;", typeOf("alter"), [["INT", 0, null, 0]]);
await succeeds("alter table person alter column alter int not null default 5;", typeOf("alter"), [["INT", 1, "5", 0]], "update person set alter = '1' where alter is null;");
await succeeds("alter table person modify column alter int;", "select sum(\"alter\") from person", [[25]]);
await succeeds("alter table person modify alter int default 6;", typeOf("alter"), [["INT", 0, "6", 0]]);
await succeeds("alter table person modify groesse int;", "select groesse from person order by id", [[2], [2], [null]]);   // 1.5 is rounded as in MySQL
await succeeds("alter table person modify alter int;", "select \"alter\" from person", [[3], [13], [null]], "update person set alter = '2.5' where alter = '12';");
await succeeds("alter table person modify alter int;", "select \"alter\" from person", [[-3], [13], [null]], "update person set alter = '-2.5' where alter = '12';");
await succeeds("alter table person modify groesse varchar(10);", "select groesse from person order by id", [["1.5"], ["2"], [null]]);
await succeeds("alter table person modify groesse decimal(5, 2);", typeOf("groesse"), [["decimal(5, 2)", 0, null, 0]]);
await succeeds("alter table person modify geburt datetime;", "select geburt from person order by id", [["2010-02-03 00:00:00"], [null], [null]]);
await succeeds("alter table person modify geburt date;", "select geburt from person order by id", [["2010-02-03"], [null], [null]], "alter table person modify geburt datetime;");
await succeeds("alter table person modify art varchar(3);", "select art from person order by id", [["a"], ["b"], [null]]);
await succeeds("alter table person modify art enum('a', 'b', 'c');", typeOf("art"), [["textEnum", 0, null, 0]]);
await succeeds("alter table person modify name varchar(30);", typeOf("name"), [["varchar(30)", 0, null, 0]]);
await succeeds("alter table person alter column name set data type varchar(30);", typeOf("name"), [["varchar(30)", 1, "'x'", 0]]);
await succeeds("alter table person modify id int auto_increment;", typeOf("id"), [["INTEGER", 0, null, 1]]);
await succeeds("alter table person modify id bigint;", typeOf("id"), [["bigint", 0, null, 1]]);
await succeeds("alter table person alter id set data type bigint;", "select sql like '%autoincrement%' from sqlite_master where name = 'person'", [[1]]);
await succeeds("alter table klasse modify id int auto_increment;", "select sql like '%autoincrement%' from sqlite_master where name = 'klasse'", [[1]]);
await succeeds("alter table klasse modify name varchar(12) unique;", "select name from sqlite_master where type = 'index' and tbl_name = 'klasse' and sql is not null", [["klasse_name"]]);
await succeeds("alter table person modify klasse_id int;", "select \"table\", \"from\", \"to\" from pragma_foreign_key_list('person')", [["klasse", "klasse_id", "id"]]);
await fails("alter table person modify name int;", "3 Werte passen nicht, z.B. 'Eva', 'Max', 'Udo'");
await fails("alter table person modify name decimal(5, 2);", "3 Werte passen nicht");
await fails("alter table person modify name varchar(2);", "varchar(2)");
await fails("alter table person modify alter date;", "'12'");
await fails("alter table person modify art enum('a', 'c');", "'b'");
await fails("alter table person modify alter int not null;", "null-Wert");
await fails("alter table person modify id varchar(5);", "note.person_id");
await fails("alter table person modify klasse_id varchar(5);", "klasse.id");
await fails("alter table person modify gibtsnicht int;", "keine Spalte");
await fails("alter table person modify alter int default 'abc';", "passt nicht zum Datentyp");
await fails("alter table person alter column name set data type int;", "passt nicht zum Datentyp");
await fails("alter table person alter column alter set data type int not null;", "darf nur der Datentyp");
await fails("alter table person modify alter int auto_increment;", "Autoincrement");
await fails("alter table person modify alter int primary key;", "schon einen Primärschlüssel");
await fails("alter table person modify klasse_id int unique;", "nicht eindeutig");

{
    let database = await makeDatabase();
    await database.run("alter table person modify name varchar(30);");
    check("hint: modify loses attributes", database.lastInfos.some(i => i.includes("not null, default 'x'")), database.lastInfos.join());
}

// Default and not null

await succeeds("alter table person alter column alter set default null;", typeOf("alter"), [["varchar(5)", 0, "null", 0]]);
await succeeds("alter table person alter column name drop default;", typeOf("name"), [["varchar(20)", 1, null, 0]]);
await succeeds("alter table person alter column aktiv set default true;", typeOf("aktiv"), [["boolean", 0, "true", 0]]);
await succeeds("alter table person alter column name drop not null;", typeOf("name"), [["varchar(20)", 0, "'x'", 0]]);
await succeeds("alter table note alter column wert set not null;", "select \"notnull\" from pragma_table_info('note') where name = 'wert'", [[1]]);
await fails("alter table person alter column alter set not null;", "einen null-Wert");
await fails("alter table person alter column id drop not null;", "Primärschlüssel");
await fails("alter table person alter column groesse set default 'abc';", "passt nicht zum Datentyp");
await fails("alter table person alter column groesse set default now();", "Konstante");

// Add and drop columns

await succeeds("alter table person add column plz varchar(5) default '80331';", "select plz from person", [["80331"], ["80331"], ["80331"]]);
await fails("insert into person(name, plz) values ('a', '123456');", "length", "alter table person add plz varchar(5);");
await succeeds("alter table person add n int not null;", "select n from person", [[0], [0], [0]]);   // as MySQL
await succeeds("alter table person add n varchar(5) not null;", "select n from person", [[""], [""], [""]]);
await succeeds("alter table person add n enum('x', 'y') not null;", "select n from person", [["x"], ["x"], ["x"]]);
await fails("alter table person add n date not null;", "default-Wert nötig");
await succeeds("alter table leer add n date not null;", "select \"notnull\" from pragma_table_info('leer') where name = 'n'", [[1]], "create table leer(a int);");
await succeeds("alter table klasse2 add id int primary key auto_increment;", "select id, a from klasse2", [[1, 7], [2, 8]], ["create table klasse2(a int);", "insert into klasse2 values (7), (8);"]);
await succeeds("alter table person add k2 int references klasse(id);", "select id from pragma_foreign_key_list('person')", [[0], [1]]);
await succeeds("alter table person add k2 int default 1 references klasse(id);", "select k2 from person", [[1], [1], [1]]);
await fails("alter table person add k2 int default 77 references klasse(id);", "Fremdschlüssel");
await fails("alter table person add k2 int references klasse(name);", "weder Primärschlüssel");
await succeeds("alter table person add u int unique;", "select count(*) from sqlite_master where name = 'person_u'", [[1]]);
await fails("alter table person add u int default 3 unique;", "eindeutig");
await fails("alter table person add Name int;", "schon eine Spalte");
await succeeds("alter table person drop column groesse;", "select sql from sqlite_master where name = 'i_two'", [['CREATE INDEX "i_two" on "person"(geburt)']]);
await fails("alter table person drop name;", "nicht mehr eindeutig", "drop view v_alter;");
await succeeds("alter table t drop column id;", "select name from pragma_table_info('t')", [["a"]], "create table t(id int primary key, a int);");
await fails("alter table person drop column alter;", "View v_alter");
await fails("alter table person drop column klasse_id;", "person_ibfk_1");
await fails("alter table person drop column id;", "Tabelle note");
await fails("alter table person drop column gibtsnicht;", "keine Spalte");
await fails("alter table leer drop column a;", "einzige Spalte", "create table leer(a int);");
await fails("alter table person drop column groesse cascade;", "cascade");
await succeeds("alter table person drop column groesse restrict;", "select count(*) from pragma_table_info('person')", [[7]]);

// Rename

await succeeds("alter table person rename to mensch;", "select \"table\" from pragma_foreign_key_list('note')", [["mensch"]]);
await succeeds("alter table person rename column name to nachname;", "select name from pragma_table_info('v_alter')", [["nachname"], ["alter"]]);
await fails("alter table person rename to klasse;", "Es gibt schon");
await fails("alter table person rename column name to art;", "schon eine Spalte");
await fails("alter table person rename name to art;", "Hinter rename");

// Constraints and indexes

await succeeds("alter table ohne add primary key (a, b);", "select name, \"notnull\", pk from pragma_table_info('ohne')", [["a", 1, 1], ["b", 1, 2]], "create table ohne(a int, b int);");
await succeeds("alter table ohne add constraint pk primary key (a);", "select pk from pragma_table_info('ohne')", [[1], [0]], "create table ohne(a int, b int);");
await fails("alter table person add primary key (name);", "schon einen Primärschlüssel");
await succeeds("alter table note drop primary key;", "select sum(pk) from pragma_table_info('note')", [[0]]);
await fails("alter table person drop primary key;", "note.person_id");
await fails("alter table ohne drop primary key;", "keinen Primärschlüssel", "create table ohne(a int, b int);");
await succeeds("alter table note add constraint fk_w foreign key (wert) references note(id) on delete set null;", null, null, "update note set wert = 1 where id > 0;");
await fails("alter table note add foreign key (wert) references klasse(id);", "2 Werte der Spalte wert kommen in klasse.id nicht vor, z.B. 3, 4");
await fails("alter table note add foreign key (wert) references gibtsnicht(id);", "nicht bekannt");
await succeeds("alter table note drop foreign key note_ibfk_1;", "select count(*) from pragma_foreign_key_list('note')", [[0]]);
await succeeds("alter table note drop constraint note_ibfk_1;", "select count(*) from pragma_foreign_key_list('note')", [[0]]);
await succeeds("alter table person drop constraint u_name;", "select count(*) from pragma_index_list('person')", [[2]]);
await succeeds("alter table person drop index u_name;", "select count(*) from pragma_index_list('person')", [[2]]);
await fails("alter table person drop constraint xy;", "Vorhanden: PRIMARY, person_ibfk_1, u_name");
await succeeds("alter table person add constraint u2 unique (geburt);", "select \"unique\" from pragma_index_list('person') where name = 'u2'", [[1]]);
await succeeds("alter table person add unique key u2 (name);", "select \"unique\" from pragma_index_list('person') where name = 'u2'", [[1]]);
await succeeds("alter table person drop constraint u2;", "select count(*) from pragma_index_list('person')", [[3]], "alter table person add unique u2 (name);");
await fails("alter table person add unique (klasse_id);", "Mehrfach vorhanden ist z.B. 1");
await succeeds("alter table person add index (name, art);", "select count(*) from sqlite_master where name = 'person_name_art'", [[1]]);
await fails("alter table person add index i_name (name);", "Es gibt schon");
await succeeds("alter table person drop index i_name;", "select count(*) from sqlite_master where name = 'i_name'", [[0]]);
await succeeds("alter table person rename index i_name to i_neu;", "select sql from sqlite_master where name = 'i_neu'", [['CREATE INDEX "i_neu" on "person"(name)']]);
await fails("alter table person rename index xy to z;", "Vorhanden: i_name, i_two");

// Foreign keys with several columns

const parent = "create table p(x int, y varchar(5), z int, primary key(x, y), constraint u_yz unique(y, z));";
const parentData = "insert into p values (1, 'a', 10), (1, 'b', 20), (2, 'a', 30);";
const child = "create table c(id int primary key, a int, b varchar(5), d int);";
const childWithKey = "create table c(id int primary key, a int, b varchar(5), constraint fk_c foreign key (a, b) references p(x, y) on delete cascade on update set null);";
const foreignKeysOf = (table) => `select "from", "to", on_delete, on_update from pragma_foreign_key_list('${table}') order by id, seq`;

await succeeds(childWithKey, foreignKeysOf("c"), [["a", "x", "CASCADE", "SET NULL"], ["b", "y", "CASCADE", "SET NULL"]], [parent, parentData]);
await succeeds("insert into c values (1, 1, 'b'), (2, 7, null);", "select count(*) from c", [[2]], [parent, parentData, childWithKey]);
await fails("insert into c values (1, 2, 'b');", "FOREIGN KEY constraint failed", [parent, parentData, childWithKey]);
await succeeds("create table person2(vn varchar(5), nn varchar(5), chef_vn varchar(5), chef_nn varchar(5), primary key(vn, nn), foreign key(chef_vn, chef_nn) references person2(vn, nn));",
    foreignKeysOf("person2"), [["chef_vn", "vn", "NO ACTION", "NO ACTION"], ["chef_nn", "nn", "NO ACTION", "NO ACTION"]]);
await fails("create table c(a int, b int, foreign key (a, b) references p(x));", "", [parent]);
await fails("create table c(a int, foreign key (a) references p(x, y));", "", [parent]);
await fails("create table c(a int references p(x, y));", "", [parent]);
await succeeds("alter table c add constraint fk foreign key (A, b) references P(x, Y) on delete cascade;", foreignKeysOf("c"), [["a", "x", "CASCADE", "NO ACTION"], ["b", "y", "CASCADE", "NO ACTION"]],
    [parent, parentData, child, "insert into c values (1, 1, 'b', 1), (2, 7, null, 1), (3, null, 'q', 1);"]);
await succeeds("alter table c add foreign key (b, d) references p(y, z);", foreignKeysOf("c"), [["b", "y", "NO ACTION", "NO ACTION"], ["d", "z", "NO ACTION", "NO ACTION"]], [parent, parentData, child]);
await fails("alter table c add foreign key (a, b) references p(x, y);", "2 Wertekombinationen der Spalten a, b kommen in p(x, y) nicht vor, z.B. 2, 'b'; 7, 'a'",
    [parent, parentData, child, "insert into c values (1, 2, 'b', 1), (2, 7, 'a', 1), (3, 1, 'a', 1);"]);
await fails("alter table c add foreign key (a, b) references p(x, z);", "p(x, z) sind zusammen weder", [parent, child]);
await fails("alter table c add foreign key (a) references p(x);", "p.x ist weder", [parent, child]);
await fails("alter table c add foreign key (a, b) references p(x);", "hier: 2 und 1", [parent, child]);
await fails("alter table c add foreign key (a, q) references p(x, y);", "keine Spalte mit dem Bezeichner q", [parent, child]);
await fails("alter table c add foreign key (a, b) references p(x, q);", "keine Spalte mit dem Bezeichner q", [parent, child]);
await fails("alter table p drop primary key;", "c(a, b)", [parent, childWithKey]);
await fails("alter table p drop column y;", "Fremdschlüssel der Tabelle c", [parent, childWithKey]);
await fails("alter table c drop column b;", "Fremdschlüssel fk_c", [parent, childWithKey]);
await succeeds("alter table p drop constraint u_yz;", "select count(*) from pragma_index_list('p')", [[1]], [parent, parentData, childWithKey]);
await succeeds("alter table c drop foreign key fk_c;", foreignKeysOf("c"), [], [parent, childWithKey]);
await succeeds("alter table c modify a bigint;", foreignKeysOf("c"), [["a", "x", "CASCADE", "SET NULL"], ["b", "y", "CASCADE", "SET NULL"]], [parent, parentData, childWithKey]);
await succeeds("alter table p rename column y to y2;", foreignKeysOf("c"), [["a", "x", "CASCADE", "SET NULL"], ["b", "y2", "CASCADE", "SET NULL"]], [parent, parentData, childWithKey]);
// both foreign keys use column b
await fails("alter table klasse2 drop column n;", "Fremdschlüssel der Tabelle c", [parent, "create table klasse2(n varchar(5) primary key, m int);",
    "create table c(a int, b varchar(5), foreign key (a, b) references p(x, y), foreign key (b) references klasse2(n));"]);

{
    let database = await makeDatabase([parent]);
    let error = await database.run("create table c(a int, b int, foreign key (a, ) references p(x, y));");
    check("column of foreign key missing", error?.includes("Bezeichner der Fremdschlüsselspalte"), error);
}
{
    // hints of the compiler
    let warnings = async (sql) => {
        let database = await makeDatabase([parent]);
        await database.run(sql);
        return database.lastWarnings.join("|");
    }
    let warning = await warnings("create table c(a int, b varchar(5), foreign key (a, b) references p(x, y));");
    check("reference to combined primary key", warning == "", warning);
    let database = await makeDatabase([parent]);
    await database.run("create table c(a int, b varchar(5), d int, foreign key (b, d) references p(y, z));");
    check("reference to unique columns", database.lastWarnings.length == 0
        && database.lastInfos.join("|").includes("p(y, z) sind zusammen nicht der Primärschlüssel"), database.lastInfos.join("|"));
    warning = await warnings("create table c(a int, b int, primary key (a), foreign key (b) references c(a));");
    check("reference to primary key of the same table", warning == "", warning);
}

// References without columns refer to the primary key

const swapped = "create table s(x int, y varchar(5), primary key(y, x));";
const structureOf = async (database) => { await new Promise(resolve => database.databaseTool.retrieveDatabaseStructure(resolve)); return database.databaseTool.databaseStructure.tables; };

await succeeds("create table c(id int primary key, k int references klasse on delete cascade, m int not null);", foreignKeysOf("c"), [["k", null, "CASCADE", "NO ACTION"]]);
await succeeds("create table c(id int primary key, k int, foreign key (k) references klasse);", foreignKeysOf("c"), [["k", null, "NO ACTION", "NO ACTION"]]);
await succeeds("create table c(a int, b varchar(5), foreign key (a, b) references p on update cascade);", foreignKeysOf("c"), [["a", null, "NO ACTION", "CASCADE"], ["b", null, "NO ACTION", "CASCADE"]], [parent]);
await succeeds("create table c(id int primary key, vor int references c);", foreignKeysOf("c"), [["vor", null, "NO ACTION", "NO ACTION"]]);
await succeeds("create table c(b varchar(5), a int, foreign key (b, a) references s);", "select count(*) from pragma_foreign_key_list('c')", [[2]], [swapped]);
await fails("insert into c values (1, 77);", "FOREIGN KEY constraint failed", ["create table c(id int primary key, k int references klasse);"]);
await succeeds("insert into c values (1, 2), (2, null);", "select count(*) from c", [[2]], ["create table c(id int primary key, k int references klasse);"]);
await succeeds("alter table note add foreign key (id) references klasse;", foreignKeysOf("note") + " limit 1", [["id", "id", "NO ACTION", "NO ACTION"]]);
await succeeds("alter table person add k2 int references klasse;", "select count(*) from pragma_foreign_key_list('person')", [[2]]);
await fails("alter table note add foreign key (wert) references klasse;", "kommen in klasse.id nicht vor");
await fails("alter table c add foreign key (a, b) references p;", "2 Wertekombinationen", [parent, parentData, child, "insert into c values (1, 2, 'b', 1), (2, 7, 'a', 1);"]);
await fails("alter table c add foreign key (a) references p;", "p(x, y) hat 2 Spalten", [parent, child]);
await fails("alter table note add foreign key (wert) references o;", "o hat keinen Primärschlüssel", ["create table o(a int);"]);
await fails("alter table note add foreign key (wert) references klasse(;", "referenzierten Spalte wird erwartet");
await fails("create table c(k int references klasse(, m int);", "");
await fails("alter table p drop primary key;", "c(a, b)", [parent, "create table c(a int, b varchar(5), foreign key (a, b) references p);"]);
await fails("alter table p drop column y;", "Fremdschlüssel der Tabelle c", [parent, "create table c(a int, b varchar(5), foreign key (a, b) references p);"]);
await fails("alter table kurs modify id date;", "c.k", ["create table kurs(id int primary key);", "create table c(k int references kurs);"]);
await succeeds("alter table c modify m bigint;", foreignKeysOf("c"), [["k", null, "NO ACTION", "NO ACTION"]], ["create table c(k int references klasse, m int);"]);
{
    let messages = async (sql) => {
        let database = await makeDatabase([parent, swapped, "create table o(a int);"]);
        await database.run(sql);
        return database.lastErrors.concat(database.lastWarnings).join("|");
    }
    for (let [sql, expected] of [
        ["create table c(k int references klasse);", ""],
        ["create table c(k int references klasse, m int, foreign key (m) references note on delete set null);", ""],
        ["create table c(b varchar(5), a int, foreign key (b, a) references s);", ""],
        ["create table c(vn varchar(5), nn varchar(5), a varchar(5), b varchar(5), primary key(vn, nn), foreign key (a, b) references c);", ""],
        ["create table c(a int references o);", "o hat keinen Primärschlüssel"],
        ["create table c(a int references c);", "c hat keinen Primärschlüssel"],
        ["create table c(a int references p);", "p(x, y) hat 2 Spalten, der Fremdschlüssel aber 1"],
        ["create table c(a int, b int, foreign key (a, b) references klasse);", "klasse(id) hat 1 Spalte, der Fremdschlüssel aber 2"],
        ["create table c(k date references klasse);", "umgewandelt"]
    ]) {
        let actual = await messages(sql);
        check(sql, expected == "" ? actual == "" : actual.includes(expected), actual);
    }

    let database = await makeDatabase([swapped]);
    await database.run("create table c(b varchar(5), a int, k int references klasse, foreign key (b, a) references s);");
    let table = (await structureOf(database)).find(t => t.name == "c");
    let references = table.columns.map(c => c.references?.table.name + "." + c.references?.name).join(" ");
    check("references of the columns", references == "s.y s.x klasse.id", references);
    check("foreign keys", JSON.stringify(table.foreignKeys.map(fk => fk.referencedColumns).sort()) == '[["id"],["y","x"]]', JSON.stringify(table.foreignKeys));
}

// Datatype missing or unknown

await fails("create table c(a int, b foo);", "Datentyp der Spalte b fehlt");
await fails("create table c(a int, b);", "Datentyp der Spalte b fehlt");
await fails("create table c(a int, b foo, foreign key (b) references klasse(id));", "Datentyp der Spalte b fehlt");
await fails("alter table person add b foo;", "Datentyp");
{
    let database = await makeDatabase();
    let error = await database.run("create table c1(a int);\ncreate table c2(a foo);\ncreate table c3(a int);");
    check("other statements are executed", error?.includes("Datentyp") && database.query("select name from sqlite_master where name like 'c_'") == '[["c1"],["c3"]]', error);
}

// Erroneous or unsupported statements

await fails("alter table person add a int, add b int;", "nur eine Änderung");
await fails("alter table person change column name n varchar(5);", "change column");
await fails("alter table person add a int first;", "Position");
await fails("alter table person modify name varchar(20) after id;", "Position");
await fails("alter table person add check (id > 0);", "CHECK");
await fails("alter table person add constraint c check (id > 0);", "CHECK");
await fails("alter table person auto_increment = 7;", "Tabellenoptionen");
await fails("alter table gibtsnicht drop column x;", "nicht bekannt");
await fails("alter table v_person add x int;", "View");
await fails("alter table person;", "Hinter dem Tabellennamen");
await fails("alter table person drop column;", "Bezeichner einer Spalte");
await fails("alter table person rename column name to;", "neue Bezeichner");
await fails("alter table person rename to;", "neue Bezeichner");
await fails("alter table person add constraint c;", "primary key, foreign key oder unique");
await fails("alter table;", "Erwartet wird");
await fails("alter table t add primary key (a);", "null", ["create table t(a int, b int);", "insert into t(b) values (1);"]);
await fails("alter table t add primary key (a);", "eindeutig", ["create table t(a int, b int);", "insert into t(a) values (1), (1);"]);
await fails("alter table person add constraint u_name unique (geburt);", "u_name");
await fails("alter table person modify `alter` int not null default 'x';", "passt nicht zum Datentyp");

await fails("alter table person foo bar;", "Hinter dem Tabellennamen");
await fails("alter table person alter column name;", "Hinter alter column");
await fails("alter table person alter column name set foo;", "Hinter alter column");
await fails("alter table person drop constraint;", "Name eines Constraints");
await fails("create table t(a int key, b int default current_timestamp key);", "primary key");

// Triggers, special tables

{
    // trigger uses the column, foreign key refers to a column which isn't unique
    let database = await makeDatabase();
    database.db.exec("create trigger t_p after insert on klasse begin update person set groesse = 1 where id = 1; end;");
    let content = database.getContent();
    let error = await database.run("alter table person drop column groesse;");
    check("trigger uses column", error?.includes("Trigger t_p"), error);
    database.db.exec("drop trigger t_p; pragma foreign_keys = off; create table fk(a varchar(10) references klasse(name)); insert into fk values ('9a'); pragma foreign_keys = on;");
    error = await database.run("alter table klasse modify name varchar(12);");
    check("existing foreign key mismatch", error == null, error);
    error = await database.run("alter table person modify groesse int;");
    check("foreign key mismatch of other table", error == null, error);
}
{
    let database = await makeDatabase();
    database.db.exec("create table w(a int primary key, b varchar(5)) without rowid; insert into w values (1, '2'); create table g(a int, b int generated always as (a + 1) stored); insert into g(a) values (1);");
    let error = await database.run("alter table w modify b int;");
    check("without rowid", error == null && database.query("select * from w") == "[[1,2]]", error);
    error = await database.run("alter table w drop primary key;");
    check("without rowid: drop primary key", error?.includes("Aufbau"), error);
    error = await database.run("alter table g modify b varchar(5);");
    check("generated column", error?.includes("Aufbau"), error);
    error = await database.run("alter table g modify a varchar(5);");
    check("generated stored column", error == null && database.query("select * from g") == '[["1",2]]', error + database.query("select * from g"));
}

// Several statements at once, preserved parts of the definition, comments

{
    let database = await makeDatabase();
    let error = await database.run("alter table person add a int;\nalter table person modify a varchar(7);\nalter table person rename column a to b;\nalter table person modify b int; /* x */");
    check("several statements", database.query("select type from pragma_table_info('person') where name = 'b'") == '[["INT"]]', error);
    database.checkReplay();
}
{
    let database = await makeDatabase();
    database.db.exec(`create table spezial([a b] INTEGER PRIMARY KEY, -- Kommentar, mit Komma
        "c""d" NVARCHAR(10) COLLATE NOCASE CONSTRAINT cc CHECK("c""d" <> ','), e DEFAULT (1 + 2), f INT GENERATED ALWAYS AS (e * 2) VIRTUAL,
        g INT REFERENCES klasse(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED NOT NULL DEFAULT 1, CONSTRAINT "x y" CHECK(e > 0), UNIQUE(e, "c""d"));
        insert into spezial("c""d", g) values ('u', 1); create index i_s on spezial(lower("c""d")) where e > 1;
        create trigger t_s after insert on spezial begin update klasse set name = 'T' where id = 1; end;`);
    database.template = database.db.export();
    let error = await database.run("alter table spezial alter column e set data type int;");
    check("special table", error == null, error);
    let sql = JSON.parse(database.query("select sql from sqlite_master where name = 'spezial'"))[0][0];
    for (let part of [`"c""d" NVARCHAR(10) COLLATE NOCASE CONSTRAINT cc CHECK("c""d" <> ',')`, "f INT GENERATED ALWAYS AS (e * 2) VIRTUAL", "ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED",
        `constraint "x y" CHECK(e > 0)`, `UNIQUE(e, "c""d")`, "DEFAULT (1 + 2)"]) {
        check("special table: " + part, sql.includes(part), sql);
    }
    check("special table: data", database.query("select * from spezial") == '[[1,"u",3,6,1]]', database.query("select * from spezial"));
    check("special table: index, trigger", database.query("select count(*) from sqlite_master where name in ('i_s', 't_s')") == "[[2]]");
    database.checkReplay();
    error = await database.run("alter table spezial drop column e;");
    check("special table: drop column", error?.includes("x y") && error.includes("berechnete Spalte f") && error.includes("i_s"), error);
}
{
    let database = await makeDatabase();
    await database.run("alter table person /* 1 */ modify alter /* 2 */ int;");
    check("comment in original statement", !(await database.run("select alter from person")) && database.storedStatements.length == 1);
    database.checkReplay();
}
{
    // autoincrement: id 4 ("Weg") must not be assigned again
    let database = await makeDatabase("alter table person modify groesse int;");
    await database.run("insert into person(name) values ('Neu');");
    check("autoincrement continues", database.query("select max(id) from person") == "[[5]]", database.query("select max(id) from person"));
}
{
    // someone else adds a column between translation and execution
    let database = await makeDatabase();
    let executeQuery = database.databaseTool.executeQuery;
    let original = database.databaseTool;
    let error = null;
    let module = new Module(null, null);
    module.clear();
    module.tokenList = new Lexer().lex("alter table person modify groesse int;").tokens;
    new Parser().parse(module);
    let script = await new AlterTableTranslator(original).translate(module.sqlStatements[0].ast, "alter table person modify groesse int");
    database.db.exec("alter table person add column fremd int");
    executeQuery(script, () => { }, (e) => { error = e; });
    check("concurrent change", error != null && translateAlterTableError(error).includes("inzwischen"), error);
    check("concurrent change: column is preserved", database.query("select count(*) from pragma_table_info('person') where name = 'fremd'") == "[[1]]");
}
{
    // erroneous view
    let database = await makeDatabase();
    database.db.exec("create view v_kaputt as select nix from person");
    let error = await database.run("alter table person rename column groesse to g;");
    check("erroneous view", error?.includes("drop view v_kaputt"), error);
    check("erroneous view doesn't hide tables", database.databaseTool.databaseStructure.tables.some(t => t.name == "person" && t.columns.length == 8));
    check("alter table in spite of erroneous view", await database.run("alter table person modify groesse int;") == null);
}

// Rebuild every table of the sample databases: data and all other objects have to stay the same

for (let file of fs.readdirSync(path.join(root, 'public/assets/databases')).filter(f => f.endsWith('.sqLite'))) {
    let buffer = fs.readFileSync(path.join(root, 'public/assets/databases', file));
    if (buffer[0] == 0x78) buffer = require('pako').inflate(buffer);
    let database = new TestDatabase(new Uint8Array(buffer));
    let tables = JSON.parse(database.query("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'")).map(row => row[0]);
    let content = () => JSON.stringify([tables.map(t => [database.query(`select * from "${t}"`), database.query(`pragma table_info("${t}")`), database.query(`pragma foreign_key_list("${t}")`)]),
        database.query("select type, name, sql from sqlite_master where type <> 'table' order by 1, 2")]);
    let before = content();
    let time = performance.now();
    for (let table of tables) {
        let column = JSON.parse(database.query(`select name, dflt_value from pragma_table_info("${table}")`))[0];
        let sql = `alter table \`${table}\` alter column \`${column[0]}\` ` + (column[1] == null ? "drop default;" : `set default ${column[1]};`);
        let error = await database.run(sql);
        check(`${file}: ${sql}`, error == null, error);
    }
    time = performance.now() - time;
    check(`${file}: content`, content() == before);
    database.checkReplay();
    console.log(`${file}: ${tables.length} tables rebuilt in ${Math.round(time)} ms`);
}

console.log(`${passed} checks passed, ${failed} failed`);
await server.close();
process.exit(failed > 0 ? 1 : 0);
