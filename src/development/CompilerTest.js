// Regression test for lexer, parser, type check and translation (see documentation/claude-tasks/bug-hunting.md). Statements are
// compiled and executed in the same way as the SQL-IDE does, but with Node.js instead of the browser.
//
// Usage (from the repository root):
//   node src/development/CompilerTest.js

import { createServer } from 'vite';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);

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
    root: process.cwd(), configFile: false, appType: 'custom', logLevel: 'error', plugins: [stubPlugin],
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
const { AlterTableTranslator } = await load('compiler/parser/AlterTableTranslator.ts');
const { DatabaseTool } = await load('sqljs-worker/DatabaseTools.ts');
const { executeSQL, getOriginalStatement } = await load('sqljs-worker/AtomicScript.ts');
const { createDb } = await load('sqljs-worker/sqljsWorkerTools.ts');
const { MySqlImporter } = await load('../tools/MySqlImporter.ts');

const sqlJsFolder = path.dirname(require.resolve('sql.js/dist/sql-wasm.js'));
const SQL = await require('sql.js/dist/sql-wasm.js')({ locateFile: file => path.join(sqlJsFolder, file) });

const structure = `
create table klasse(id int primary key auto_increment, bez varchar(20) not null, raum int, beginn time);
create table schueler(id int primary key auto_increment, name varchar(30) not null, plz varchar(5), jahre int, geburt date, aktiv boolean,
    farbe enum('rot', 'grün', 'a, b'), angemeldet datetime, note decimal(3, 1), klasse_id int references klasse(id));
create table eltern(id int primary key auto_increment, name varchar(30), schueler_id int references schueler(id));
create view v as select klasse_id, count(*) as anzahl, avg(jahre) as schnitt from schueler group by klasse_id;
insert into klasse(bez, raum, beginn) values ('5a', 1, '08:00:00'), ('5b', 2, '08:45:00'), ('6a', null, null);
insert into schueler(name, plz, jahre, geburt, aktiv, farbe, angemeldet, note, klasse_id) values
    ('Anna', '80331', 11, '2012-03-01', true, 'rot', '2022-09-01 10:30:00', 1.5, 1),
    ('Ben', '01067', 12, '2011-05-07', false, 'grün', '2022-09-02 11:00:00', 2.0, 1),
    ('Cem', '80331', 11, null, true, null, null, null, 2),
    ('Dora', null, 13, '2010-12-31', null, 'a, b', '2021-01-01 00:00:00', 3.5, null);
insert into eltern(name, schueler_id) values ('Eva', 1), ('Fritz', 1), ('Gabi', 2), ('Anna', null);`;

class TestDatabase {

    storedStatements = [];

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

    async compile(sql) {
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
        for (let statement of module.sqlStatements) {
            statement.sql = sql.substring(statement.from.offset, statement.endOffset) + (sql.substring(statement.endOffset).trimStart().startsWith(";") ? ";" : "");
        }
        return module;
    }

    /** Executes all statements without errors. Returns the records of the last query. */
    async run(sql) {
        let module = await this.compile(sql);
        let result = null;
        for (let statement of module.sqlStatements) {
            if (statement.hasErrors) throw new Error("compiler: " + statement.firstError);
            if (statement.ast.type == TokenType.omittedeStatement) continue;
            if (statement.ast.type == TokenType.keywordSelect) {
                let last = statement.ast;
                while (last.union != null) last = last.union;
                let translated = translateQuery(statement) + (last.limitNode == null && last.values == null ? " limit 100000" : "");
                try {
                    result = this.db.exec(translated)[0] ?? { columns: [], values: [] };
                } catch (e) {
                    throw new Error(e.message + "\n        translated: " + translated);
                }
            } else {
                let cleaned = statement.ast.type == TokenType.keywordAlter
                    ? await new AlterTableTranslator(this.databaseTool).translate(statement.ast, statement.sql) : new StatementCleaner().clean(statement);
                try {
                    executeSQL(this.db, cleaned, {}, {});
                } catch (e) {
                    throw new Error(e.message + "\n        translated: " + cleaned);
                }
                this.storedStatements.push(cleaned);
                if (statement.ast.type != TokenType.keywordCreate && getOriginalStatement(cleaned).replace(/;$/, "").replace(/`alter`/g, "alter") != statement.sql.replace(/;$/, "")) {
                    throw new Error("wrong original statement: " + cleaned);
                }
            }
        }
        return result;
    }

    getContent() {
        let objects = this.db.exec("select name, sql from sqlite_master order by 1")[0].values;
        return JSON.stringify([objects, objects.filter(o => /^create table/i.test(o[1])).map(o => this.db.exec(`select * from "${o[0]}"`)[0]?.values)]);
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

const setup = new TestDatabase(undefined);
await setup.run(structure);
const template = setup.db.export();
// exporting closes the database and its functions
const queryDatabase = new TestDatabase(template);

async function getMessages(sql, database = queryDatabase) {
    try {
        return (await database.compile(sql)).errors.flat();
    } catch (e) {
        return [{ level: "exception", text: e.stack }];
    }
}

const toText = (messages) => JSON.stringify(messages.map(m => m.level + ": " + m.text));

/** The statement can't be executed. expected: part of the only error message */
async function red(sql, expected) {
    let messages = (await getMessages(sql)).filter(m => m.level != "info");
    check(sql, messages.length == 1 && messages[0].level == "error" && messages[0].text.includes(expected), `expected error: ${expected}\n    actual: ${toText(messages)}`);
}

/** The statement can be executed, but there's a warning. */
async function yellow(sql, expected) {
    let messages = (await getMessages(sql)).filter(m => m.level != "info");
    check(sql, messages.length == 1 && messages[0].level == "warning" && messages[0].text.includes(expected), `expected warning: ${expected}\n    actual: ${toText(messages)}`);
    await execute(sql);
}

async function execute(sql) {
    try {
        let result = await new TestDatabase(template).run(sql);
        passed++;
        return result;
    } catch (e) {
        check(sql, false, e.message);
    }
}

async function green(sql) {
    let messages = (await getMessages(sql)).filter(m => m.level != "info");
    check(sql, messages.length == 0, toText(messages));
}

/** Query without any message. expected: records, a single column may be written without brackets */
async function query(sql, ...expected) {
    await green(sql);
    let result = await execute(sql);
    if (result == null) return;
    let actual = JSON.stringify(result.values);
    expected = JSON.stringify(expected.map(r => Array.isArray(r) ? r : [r]));
    check(sql, actual == expected, `expected: ${expected}\n    actual:   ${actual}`);
}

/** Executes statements which change the database and then a query. Afterwards the database is rebuilt from the stored statements. */
async function change(sql, querySQL, ...expected) {
    let database = new TestDatabase(template);
    try {
        await database.run(sql);
        let actual = JSON.stringify(database.db.exec(querySQL)[0]?.values ?? []);
        expected = JSON.stringify(expected.map(r => Array.isArray(r) ? r : [r]));
        check(sql, actual == expected, `expected: ${expected}\n    actual:   ${actual}`);

        let copy = createDb(SQL, template);
        for (let statement of database.storedStatements) executeSQL(copy, statement, {}, {});
        let content = TestDatabase.prototype.getContent.call({ db: copy });
        check(sql + " (rebuilt)", content == database.getContent(), content + "\n" + database.getContent());
    } catch (e) {
        check(sql, false, e.message);
    }
}

// ---------------------------------------------------------------- F1: statements must not be cut off
await change("delete from eltern e where e.id = 1;", "select count(*) from eltern", 3);
await change("delete from eltern as e where e.id = 1;", "select count(*) from eltern", 3);
await red("delete from eltern using schueler where id = 1;", "using");
await red("delete from eltern where id is 10;", "=");
await red("delete from eltern where id & 1 = 1;", "&");
await red("delete from eltern where schueler_id isnull;", "is null");
await red("delete from eltern where id > 9 limit 1;", "limit");
await red("update schueler set jahre = 99 where jahre is 11;", "=");
await red("update schueler set jahre = 99 where id notnull and jahre = 11;", "is not null");
await red("create trigger t after insert on klasse begin update klasse set raum = 1 where id = 1; end;", "trigger");
{
    let module = await queryDatabase.compile("begin; update klasse set raum = 1 where id = 1; rollback; select 1 from klasse");
    let ast = module.sqlStatements.map(s => s.ast);
    check("rollback", ast.length == 4 && ast[2].isRollback && module.sqlStatements[2].hasErrors, toText(module.errors.flat()));
    module = await queryDatabase.compile("create trigger t after insert on klasse begin update klasse set raum = case when id = 1 then 1 end; delete from klasse; end; select 1 from klasse;");
    check("trigger", module.sqlStatements.length == 2 && module.sqlStatements[1].ast.type == TokenType.keywordSelect);
    module = await queryDatabase.compile("select name from schueler foo bar;\nselect 1 from klasse;");
    check("next statement", module.sqlStatements.length == 2 && module.sqlStatements[0].hasSyntaxErrors && !module.sqlStatements[1].hasErrors);
    module = await queryDatabase.compile("create table y(id int primary key, n int check n > 0, m int); select 1 from klasse;");
    check("syntax error in create table", module.sqlStatements.length == 2 && module.sqlStatements[0].hasSyntaxErrors && !module.sqlStatements[1].hasErrors);
}

// ---------------------------------------------------------------- F3, F4, E3, E4: union, intersect, except
await query("select id from schueler except select klasse_id from schueler", 3, 4);
await query("select id from schueler intersect select klasse_id from schueler", 1, 2);
await query("select id from klasse union all select id from klasse", 1, 2, 3, 1, 2, 3);
await query("select name from schueler union select name from eltern order by name limit 2", "Anna", "Ben");
await query("select 1 union select 2", 1, 2);
await query("select 1 union select 2 union all select 2 order by 1 desc;", 2, 2, 1);
await query("select 1 union select 2 intersect select 3", 1);
await query("(select id from klasse limit 1) union (select id from schueler where id = 4)", 1, 4);
await query("select 1 union distinct select 1", 1);
await red("select id, name from schueler union select id from klasse", "Anzahl von Spalten");
await red("select id from schueler limit 1 union select id from klasse", "union");
await red("select id from schueler intersect all select id from klasse", "all");
await red("select name from schueler union select bez from klasse order by raum", "Ergebnistabelle");

// ---------------------------------------------------------------- F5, F6, F7, F11, F14: lexer
await query("select name from `schueler` where id = 1 order by `name`", "Anna");
await query("select name from schueler where jahre = 0x0B and id = 1", "Anna");
await query("select name from schueler where jahre > 1.25e1", "Dora");
await query("select 1.5e+2, 1.5E2, .5, 010", [150, 150, 0.5, 10]);
await query("select 9007199254740993 || ''", "9007199254740993");
await query("-- ► Aufgabe 1\nselect '►' from klasse where id = 1 -- ►", "►");
await query("select jahre /* k */ -1 from schueler where id = 1", 10);
await query("select name # Kommentar\nfrom schueler where id = 1 # noch einer", "Anna");
await query("select\u00a0name from\u00a0schueler where id = 1", "Anna");
await query("select name from schueler where id = 1 ; ;", "Anna");
await query("select 'a\nb' from klasse where id = 1", "a\nb");
await change("insert into klasse(bez, raum) values ('x', 010);", "select raum from klasse where id = 4", 10);
await change("insert into klasse(bez) values ('C:\\\\temp');", "select bez from klasse where id = 4", "C:\\temp");
await change("update schueler set name = 'O\\'Hara' where id = 1;", "select name from schueler where id = 1", "O'Hara");
await change("update schueler set name = 'O''Hara' where id = 1;", "select name from schueler where id = 1", "O'Hara");
await query("select name from schueler where name like '%\\%%'");
await query("select '10%' like '%!%' escape '!'", 1);

// ---------------------------------------------------------------- F8, F12: date and time
await query("select name from schueler where year(geburt) = 2012", "Anna");
await query("select year(angemeldet), month(geburt), day(geburt), hour(angemeldet), minute(beginn) from schueler s join klasse k on k.id = s.klasse_id where s.id = 1", [2022, 3, 1, 10, 0]);
await query("select name from schueler where geburt >= '2012-3-1'", "Anna");
await query("select name from schueler where geburt = '2012/03/01'", "Anna");
await yellow("select name from schueler where geburt = 'gestern'", "date");
await change("insert into schueler(name, geburt) values ('x', '2020-1-5');", "select geburt from schueler where id = 5", "2020-01-05");
await change("update schueler set geburt = '2020/1/5' where id = 1;", "select geburt from schueler where id = 1", "2020-01-05");
await red("insert into schueler(name, geburt) values ('x', '2020-13-05');", "date");
await red("insert into schueler(name, geburt) values ('x', '05.01.2020');", "yyyy-mm-dd");
await query("select date '2020-1-5'", "2020-01-05");
await query("select datediff('2025-01-31', '2025-01-01'), weekday('2025-01-01'), dayofweek('2025-01-01')", [30, 2, 4]);
await query("select extract(year from geburt) from schueler where id = 1", 2012);
{
    let result = await execute("select current_date, now(), curdate(), current_timestamp from klasse where id = 1");
    check("now", /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(result?.values[0][1]) && result.values[0][0] == result.values[0][2], JSON.stringify(result));
}
await change("update schueler set angemeldet = now(), geburt = current_date where id = 1;", "select length(angemeldet), length(geburt) from schueler where id = 1", [19, 10]);
await red("update schueler set jahre = random() where id = 1;", "random");

// ---------------------------------------------------------------- F9: insert
await change("insert into klasse(bez, raum)\n\n-- Kommentar\n\nselect name, jahre from schueler where id = 1;", "select bez, raum from klasse where id = 4", ["Anna", 11]);
await red("insert into klasse(bez, raum);", "values");

// ---------------------------------------------------------------- F13: autoincrement
await change("create table t(id int auto_increment, a int, primary key (ID)); insert into t(a) values (5);", "select id, a from t", [1, 5]);
await change("create table t(id int auto_increment, a int, primary key (id, a)); insert into t(a) values (5);", "select id, a from t", [1, 5]);
await change("create table t(id bigint auto_increment primary key, a int); insert into t(a) values (5);", "select id, a from t", [1, 5]);

// ---------------------------------------------------------------- T1 to T15: valid SQL
await query("select name from schueler where farbe = 'rot'", "Anna");
await query("select name from schueler where 'rot' = farbe or farbe in ('grün') order by name", "Anna", "Ben");
await query("select max(farbe), max(name || farbe) from schueler where farbe <> 'rot' and farbe like '%r%'", ["grün", "Bengrün"]);
await query("select name from schueler where farbe is null", "Cem");
await query("select name from schueler where geburt between '2012-01-01' and '2012-12-31'", "Anna");
await query("select name from schueler where name between 'B' and 'D' and jahre not between 12 and 13", "Cem");
await query("select klasse_id from v where anzahl > 1 and schnitt >= 11", 1);
await query("select sum(anzahl) from v", 4);
await query("select max(name), min(name) from schueler", ["Dora", "Anna"]);
await query("select jahre + 1 is null, jahre + 1 in (12, 13), name || plz is null from schueler where id = 1", [0, 1, 0]);
await change("update schueler set JAHRE = 1 where id = 1;", "select jahre from schueler where id = 1", 1);
await query("select name from schueler where aktiv <> true", "Ben");
await query("select name from schueler where aktiv", "Anna", "Cem");
await yellow("select name from schueler where aktiv = 1", "boolean");
await yellow("select sum(aktiv) from schueler", "keine passende Methode");
await yellow("select name from schueler where id", "Bedingung");
await yellow("insert into schueler(name, aktiv) values ('x', 1);", "boolean");
await query("select strftime('%H', beginn), geburt || ' ', 1 || 2, geburt < angemeldet from klasse k join schueler s on s.klasse_id = k.id where s.id = 1", ["08", "2012-03-01 ", "12", 1]);
await query("select id, name from schueler natural join eltern");
await query("select id, bez, s.name from schueler s join klasse k using (id) where id = 1", [1, "5a", "Anna"]);
await query("select * from (select 1 as a, 2 as b) x natural join (select 1 as a, 3 as c) y", [1, 2, 3]);
await change("insert into klasse(id, bez) values (null, 'neu');", "select id from klasse where bez = 'neu'", 4);
await query("select name, (select s2.klasse_id from schueler s2 group by s2.klasse_id having count(*) > 1 limit 1) from schueler where id = 1", ["Anna", 1]);
await yellow("create table t(a tinyint(1) default '0', b int);", "0");
await green("create table t(a tinytext, b mediumtext, c longtext);");
await query("select s.id, s.name, count(*) from schueler s join eltern e on e.schueler_id = s.id group by s.id", [1, "Anna", 2], [2, "Ben", 1]);
await query("select s.name, k.bez, count(*) from schueler s join klasse k on s.klasse_id = k.id group by s.id order by 1", ["Anna", "5a", 1], ["Ben", "5a", 1], ["Cem", "5b", 1]);
await red("select s.name, count(*) from schueler s join eltern e on e.schueler_id = s.id group by e.id having count(*) > 5 union select e.name, 1 from eltern e, schueler s group by e.schueler_id", "GROUP BY");
await red("select s.id, count(*) from schueler s join eltern e on s.name <> e.name group by e.id", "GROUP BY");

// comparisons between texts and numbers stay errors
for (let condition of ["jahre = '11'", "plz = 80331", "jahre like '1%'", "jahre in (11, '12')", "jahre between '1' and 5"]) {
    let messages = await getMessages("select name from schueler where " + condition);
    check(condition, messages.length > 0 && messages.every(m => m.level == "error"), toText(messages));
}
await yellow("select name from schueler where geburt like '2012-%'", "like");
await red("select name from schueler where name = \"Anna\"", "'Anna'");

// ---------------------------------------------------------------- M1 to M16: errors which weren't reported
await red("select s.name from schueler s join klasse k on s.klasse = k.id", "klasse");
await red("select name from schueler order by gibtsnicht", "gibtsnicht");
await red("select klasse_id from schueler group by klasse_id having gibtsnicht > 1", "gibtsnicht");
await red("update schueler set jahre = 'abc' where id = 1", "abc");
await red("update schueler set geburt = 'gestern' where id = 1", "date");
await red("update schueler set farbe = 'lila' where id = 1", "lila");
await red("update schueler set jahre = 1.5 where id = 1", "ganze Zahlen");
await yellow("select name from schueler\nselect bez from klasse", "Strichpunkt");
await red("select name from schueler where count(*) > 1", "having");
await red("select name from schueler having count(*) > 1", "having");
await red("insert into schueler(jahre) values (5)", "name");
await red("insert into schueler(name, plz) values ('x', '123456')", "5 Zeichen");
await red("insert into schueler(name, farbe) values ('x', 'lila')", "lila");
await red("insert into schueler(name, plz) values ('x', 01067)", "01067");
await red("insert into schueler(name) values (Anna)", "'Anna'");
await red("insert into schueler(name) values (null)", "null");
await yellow("insert into klasse(bez, raum) select 'x', avg(jahre) + 0.0 from schueler where jahre = 11", "double");
await red("create table t(a int, primary key(xyz));", "xyz");
await red("create table t(a int, unique(xyz));", "xyz");
await red("create table t(a int, foreign key(xyz) references klasse(id));", "xyz");
await red("create table t();", "mindestens eine Spalte");
await yellow("create table t(a int references gibtsnicht(id));", "gibtsnicht");
await red("create table t(a int references klasse(xyz));", "xyz");
await red("create view w(a, b) as select name from schueler", "2");
await red("drop table v;", "drop view");
await red("drop view klasse;", "drop table");
await red("update v set anzahl = 1 where klasse_id = 1;", "View");
await red("select name, distinct jahre from schueler", "distinct");
await red("select jahre + 1 as x, x + 1 from schueler", "x");
await red("select a.name from schueler a, (select id from klasse b where b.id = a.klasse_id) x", "a");
await red("select count(jahre, name) from schueler", "count");
await red("select 0b101 from klasse", "0b101");
await red("select foo(name) from schueler", "foo");
await red("select sum(count(*)) from schueler", "Aggregatfunktion");
await yellow("select name from schueler where klasse_id = null", "is null");
await yellow("delete from eltern;", "where");
await yellow("update eltern set name = 'x';", "where");
{
    let messages = await getMessages("create table klasse(id int);");
    check("existing table", messages.length == 1 && messages[0].level == "info", toText(messages));
    messages = await getMessages("select name from schueler where name <> 5 + ;");
    check("one error", messages.length == 1, toText(messages));
}

// tables which are created by preceding statements
await green("create table t(a int, b varchar(10)); insert into t values (1, 'x'); select a, b from t; create view w as select a from t; select a from w; drop view w; drop table t;");
await green("create table t(a int); alter table t add b int; insert into t(b) values (1); select b from t;");
await green("create table t(a int references u(id)); create table u(id int primary key);");

// ---------------------------------------------------------------- E1 to E14
await change("update schueler set plz = null, klasse_id = default where id = 1;", "select plz, klasse_id from schueler where id = 1", [null, null]);
await query("select k.* from klasse k where id = 1", [1, "5a", 1, "08:00:00"]);
await query("select s.id, k.* from klasse k join schueler s on s.klasse_id = k.id where s.id = 3", [3, 2, "5b", 2, "08:45:00"]);
await query("select name from schueler s where not exists (select * from eltern e where e.schueler_id = s.id)", "Cem", "Dora");
await query("select case when jahre > 12 then 'alt' when jahre = 12 then 'mittel' else 'jung' end from schueler", "jung", "mittel", "jung", "alt");
await query("select case farbe when 'rot' then 1 end from schueler where id < 3", 1, null);
await yellow("select case when id = 1 then 'a' else 1 end from klasse", "case");
await query("select cast('12' as integer) + 1, cast(jahre as char(1)), cast(1.26 as decimal(4, 1)), cast('2020-01-05' as date), cast(5 as signed) from schueler where id = 1", [13, "1", 1.3, "2020-01-05", 5]);
await change("insert into klasse(bez, raum) values (upper('a'), 5 + 5), ('b', +5), ('c', (select max(id) + 1 from klasse));",
    "select bez, raum from klasse where id > 3", ["A", 10], ["b", 5], ["c", 4]);
await query("select -jahre, +jahre, not aktiv, null from schueler where id = 1", [-11, 11, 0, null]);
await query("select name from schueler where jahre in (5 + 5, 12, null) or 13 in (jahre, id)", "Ben", "Dora");
await change("update schueler s set s.jahre = 5 where s.id = 1;", "select jahre from schueler where id = 1", 5);
await query("select name as 'Vorname' from schueler where id = 1", "Anna");
await query("select coalesce(plz, 'x'), ifnull(plz, 'y'), nullif(jahre, 13), iif(jahre > 1, 'a', 'b') from schueler where id = 4", ["x", "y", null, "a"]);
await query("select substr(name, 1, 2), substring(name from 2 for 2), trim('  a '), replace(name, 'n', 'm'), instr(name, 'n') from schueler where id = 1", ["An", "nn", "a", "Amma", 2]);
await query("select group_concat(name order by name desc separator '; ') from schueler", "Dora; Cem; Ben; Anna");
await query("select left(name, 2), right(name, 2), char_length(name), lpad(name, 6, '*'), rpad(name, 5, '-'), reverse(name), repeat('ab', 2), position('n' in name) from schueler where id = 1",
    ["An", "na", 4, "**Anna", "Anna-", "annA", "abab", 2]);
await query("select sqrt(16), power(2, 3), mod(7, 3), floor(1.7), ceil(1.2), round(1.256, 2), truncate(1.29, 1), greatest(1, 3, 2), least(3, 2)", [4, 8, 1, 1, 2, 1.26, 1.2, 3, 2]);
await query("select concat(name, ' ', jahre), concat_ws('-', name, plz) from schueler where id = 1", ["Anna 11", "Anna-80331"]);

// ---------------------------------------------------------------- E15 to E32
await query("select k.bez, s.name from schueler s right join klasse k on s.klasse_id = k.id order by k.id, s.id", ["5a", "Anna"], ["5a", "Ben"], ["5b", "Cem"], ["6a", null]);
await query("select count(*) from schueler s full outer join klasse k on s.klasse_id = k.id", 5);
await change("create table t(a int check (a > 0), b int, constraint c check (a < b)); insert into t values (1, 2);", "select a, b from t", [1, 2]);
{
    let database = new TestDatabase(template);
    await database.run("create table t(a int check (a > 0), b int);");
    let error = await database.run("insert into t values (-1, 2);").catch(e => e.message);
    check("check constraint", ("" + error).includes("CHECK"), error);
    await database.run("alter table klasse add x int check(x > 0);");
    error = await database.run("insert into klasse(bez, x) values ('x', -1);").catch(e => e.message);
    check("check constraint of a new column", ("" + error).includes("CHECK"), error);
}
await green("create table t(a int constraint pk primary key, b int constraint u unique, c varchar(5), unique (b asc));");
await query("with x as (select id from klasse where id < 3), y(n) as (select max(id) from x) select n from y", 2);
await query("with recursive z(n) as (select 1 union all select n + 1 from z where n < 3) select n from z", 1, 2, 3);
await change("create unique index i on klasse(bez); drop index i;", "select count(*) from sqlite_master where name = 'i'", 0);
await query("select count(*) from schueler having count(*) > 1", 4);
await query("select name from schueler where (aktiv is true) is not false and klasse_id is not distinct from 1", "Anna");
await query("select name from schueler where (jahre, name) = (11, 'Cem') or (id, jahre) in (select 4, 13)", "Cem", "Dora");
await query("select name, row_number() over (order by jahre, name), sum(jahre) over (partition by klasse_id) from schueler where id < 3", ["Anna", 1, 23], ["Ben", 2, 23]);
await query("select count(*) filter (where jahre > 11) from schueler", 2);
await red("select row_number() from schueler", "over");
await query("values (1, 'a'), (2, 'b')", [1, "a"], [2, "b"]);
await query("select * from (values (1, 'a')) x", [1, "a"]);
await change("create table t(a int default (1 + 2), b int default +1, c varchar(5) default 'x'); insert into t default values; insert into t(a) values (default);",
    "select a, b, c from t", [3, 1, "x"], [3, 1, "x"]);
await change("create table t as select id, name from schueler where id < 3;", "select * from t", [1, "Anna"], [2, "Ben"]);
await red("insert into klasse(bez) values ('x') returning id;", "ausgeführt");
await green("create table t(a int references klasse(id) match full deferrable initially deferred);");
await query("select name from schueler order by id limit 1, 2", "Ben", "Cem");
await query("select name from schueler order by id offset 1 rows fetch next 2 rows only", "Ben", "Cem");
await query("select name from schueler where id = any (select 1) or id <> all (select id from schueler)", "Anna");
await red("select name from schueler where id > all (select 1)", "all");

// keywords as identifiers
await change("create table t(id int, start time, ende time, first int, last int, comment text, `key` int, view int, no int, action int, read int);" +
    "insert into t(id, start, first, comment, key, view) values (1, '08:00', 2, 'c', 3, 4);", "select start, first, comment, key, view from t", ["08:00:00", 2, "c", 3, 4]);
await red("create table t(id int, case int);", "case");
await change("create table t(alter int, \"order\" int); insert into t(alter) values (5); update t set alter = 6 where alter = 5;", "select * from t", [6, null]);

// MySQL
await change("insert ignore into klasse(id, bez) values (1, 'x'), (9, 'y');", "select bez from klasse where id in (1, 9)", "5a", "y");
await change("replace into klasse(id, bez) values (9, 'x');", "select bez from klasse where id = 9", "x");
await change("truncate table eltern;", "select count(*) from eltern", 0);
await green("create table t(a int(10) unsigned not null, b bigint unsigned zerofill, c longblob, d bit(1), e json, f bool, g double precision, h character varying(5)) engine=InnoDB, charset=utf8 comment='x';");

// sums of time values
await query("select sum(beginn) from klasse", "16:45:00");
await query("select avg(beginn) from klasse", "08:22:30");

// headings of translated columns
{
    let result = await execute("select char_length(name), name from schueler where id = 1;");
    check("headings", JSON.stringify(result?.columns) == '["char_length(name)","name"]', JSON.stringify(result?.columns));
}

// ---------------------------------------------------------------- import
{
    let alerts = [];
    globalThis.alert = (message) => alerts.push(message);
    let importSQL = async (sql) => {
        alerts.length = 0;
        let overlay = { show() { }, hide() { }, setProgress() { } };
        let importer = new MySqlImporter({ getWaitOverlay: () => overlay });
        importer.isInteractive = true;
        let database = new TestDatabase(undefined);
        let initializeWorker = DatabaseTool.prototype.initializeWorker;
        let exportDatabase = DatabaseTool.prototype.export;
        DatabaseTool.prototype.initializeWorker = function (template, statements, callback) {
            let errors = [];
            for (let statement of statements) {
                try {
                    executeSQL(database.db, statement, {}, {});
                } catch (e) {
                    errors.push("Error while setting up database: " + e.message + ", query: " + statement);
                }
            }
            callback(errors);
        };
        DatabaseTool.prototype.export = (callback) => callback(null);
        try {
            await importer.importFromText(sql);
        } finally {
            DatabaseTool.prototype.initializeWorker = initializeWorker;
            DatabaseTool.prototype.export = exportDatabase;
        }
        return (query) => JSON.stringify(database.db.exec(query)[0]?.values ?? []);
    };

    const dump = `/*!40101 SET NAMES utf8 */;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
DROP TABLE IF EXISTS \`artikel\`;
CREATE TABLE \`artikel\` (
  \`id\` int(10) unsigned NOT NULL,
  \`name\` varchar(50) CHARACTER SET utf8 COLLATE utf8_bin DEFAULT NULL COMMENT 'Name; des ''Artikels''',
  \`preis\` decimal(10,2) DEFAULT '0.00',
  \`text\` longtext,
  \`bild\` blob,
  \`neu\` bit(1) DEFAULT b'0',
  \`art\` set('a','b') DEFAULT 'a',
  \`menge\` double DEFAULT NULL,
  FULLTEXT KEY \`ft\` (\`text\`),
  INDEX idx (\`name\`(10))
) ENGINE=InnoDB AUTO_INCREMENT=5 CHARSET=utf8 COMMENT='x' ROW_FORMAT=DYNAMIC;
/*!40000 ALTER TABLE \`artikel\` DISABLE KEYS */;
INSERT INTO \`artikel\` VALUES (00012,'O\\'Hara ► x\\r\\ny',1.50,'mehrere
Zeilen',0x4142,b'1','a,b',1.5E10),(13,"zwei",'2.5',NULL,_binary 'AB',_binary '\\0','',1e+25);
ALTER TABLE \`artikel\` ADD PRIMARY KEY (\`id\`), ADD KEY \`n\` (\`name\`);
ALTER TABLE \`artikel\` MODIFY \`id\` int(10) unsigned NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;
DELIMITER ;;
CREATE TRIGGER t BEFORE INSERT ON artikel FOR EACH ROW BEGIN SET NEW.name = 'x'; END;;
DELIMITER ;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=\`root\`@\`localhost\` SQL SECURITY DEFINER */
/*!50001 VIEW \`teuer\` AS select \`artikel\`.\`name\` AS \`name\` from \`artikel\` where \`artikel\`.\`preis\` > 2 */;
COMMIT;
`;
    let q = await importSQL(dump);
    check("import: records", q("select id, name, preis, text, hex(bild), neu, art, menge from artikel")
        == JSON.stringify([[12, "O'Hara ► x\r\ny", 1.5, "mehrere\nZeilen", "4142", 1, "a,b", 1.5e10], [13, "zwei", 2.5, null, "4142", 0, "", 1e25]]),
        q("select id, name, preis, text, hex(bild), neu, art, menge from artikel") + alerts.join());
    check("import: view", q("select name from teuer") == '[["zwei"]]', q("select sql from sqlite_master") + alerts.join());
    check("import: message", alerts.length == 1 && alerts[0].includes("Trigger") && alerts[0].split("\n- ").length == 2, alerts.join());

    q = await importSQL("create table a(x int); create table b(x geometry); insert into a values (1); insert into b values (1); insert into a values (2) foo; insert into a values (3);");
    check("import: remaining statements", q("select x from a") == "[[1],[3]]", q("select x from a"));
    check("import: errors", ["geometry", "foo", "no such table: b"].every(t => alerts[0]?.includes(t)), alerts.join());

    // numbers and texts in columns of type binary(n)
    q = await importSQL(`create table a(id int, b binary(1) default '0', c varbinary(5) not null default 0x4142, d binary(3), e binary(2), f binary(1), g blob, h binary(3), i binary(1) default 0x30, j binary(1));
insert into a values (1, _binary '1', 0x4a61, _binary 'x\\0\\0', 0xff00, _binary '\\0', _binary 'ab', _binary '007', 0x31, _binary '1'), (2, NULL, _binary 'O\\'x', NULL, 0x4142, _binary '\x01', 0x4142, '12', '0', 0xff);
insert into a(id, d) values (3, 'yes');`);
    check("import: binary columns", q("select id, b, c, d, hex(e), f, hex(g), h, i, typeof(b), typeof(c), typeof(e), typeof(f), typeof(g), typeof(i) from a")
        == JSON.stringify([[1, 1, "Ja", "x", "FF00", 0, "6162", "007", 1, "integer", "text", "blob", "integer", "blob", "integer"],
        [2, null, "O'x", null, "4142", 1, "4142", "12", 0, "null", "text", "blob", "integer", "blob", "integer"],
        [3, 0, "AB", "yes", "", null, "", null, 0, "integer", "text", "null", "null", "null", "integer"]]), q("select * from a") + q("select sql from sqlite_master") + alerts.join());
    check("import: type of binary columns", /"b" int default 0 .*"c" varchar\(5\).*"d" varchar\(3\).*"e" blob.*"f" int .*"g" blob.*"h" varchar\(3\).*"i" int default 0 .*"j" blob/s.test(JSON.parse(q("select sql from sqlite_master"))[0][0]) && alerts.length == 0,
        q("select sql from sqlite_master") + alerts.join());

    let rows = Array.from({ length: 3000 }, (_, i) => `(${i}, 'x\\'${i}')`).join(",");
    q = await importSQL(`create table a(x int, y text); insert into a values ${rows};`);
    check("import: many records", q("select count(*), max(y) from a where y = 'x''' || x") == '[[3000,"x\'999"]]', q("select count(*), max(y) from a") + alerts.join().substring(0, 500));
}

console.log(`${passed} checks passed, ${failed} failed`);
await server.close();
process.exit(failed > 0 ? 1 : 0);
