// Regression test for the check of selected columns against the group by clause (see SymbolResolver.checkColumnsAgainstGroupBy)
// and for subqueries, the visibility of columns and sums of time values.
//
// Usage (from the repository root):
//   node src/development/GroupByTest.js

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

const load = (file) => server.ssrLoadModule('/src/client/compiler/' + file);
const { TokenType } = await load('lexer/Token.ts');
const { Lexer } = await load('lexer/Lexer.ts');
const { Parser } = await load('parser/Parser.ts');
const { Module } = await load('parser/Module.ts');
const { SymbolResolver } = await load('parser/SymbolResolver.ts');
const { StatementCleaner } = await load('parser/StatementCleaner.ts');
const { translateQuery } = await load('parser/StatementTranslator.ts');
const { createDb } = await load('../sqljs-worker/sqljsWorkerTools.ts');
const { getOriginalStatement } = await load('../sqljs-worker/AtomicScript.ts');

const sqlJsFolder = path.dirname(require.resolve('sql.js/dist/sql-wasm.js'));
const SQL = await require('sql.js/dist/sql-wasm.js')({ locateFile: file => path.join(sqlJsFolder, file) });

const column = (name, type) => ({ name: name, completeTypeSQL: type, isPrimaryKey: name == "id" });
const databaseTool = {
    databaseStructure: {
        tables: [
            { name: "tableXY", type: "table", size: 0, columns: [column("id", "integer"), column("A", "integer"), column("B", "text"), column("C", "integer"), column("d", "date")] },
            { name: "other", type: "table", size: 0, columns: [column("id", "integer"), column("xy_id", "integer"), column("E", "integer")] },
            { name: "zeit", type: "table", size: 0, columns: [column("id", "integer"), column("B", "text"), column("alter", "integer"), column("dauer", "time")] }
        ]
    }
};

/** Returns the errors of the compiler, each one with its level */
function compile(sql, setting) {
    return compileModule(sql, setting).errors.flat().map(e => e.level + ": " + e.text);
}

function compileModule(sql, setting) {
    let main = { getSettings: () => ({ getValue: () => setting }), getSemicolonAngel: () => ({ register() { } }) };
    let module = new Module(null, main);
    module.main = main;
    module.clear();
    let lexed = new Lexer().lex(sql);
    module.errors[0] = lexed.errors;
    module.tokenList = lexed.tokens;
    new Parser().parse(module);
    new SymbolResolver(databaseTool, main.getSettings()).start(module);
    return module;
}

let passed = 0;
let failed = 0;

/** expected: number of errors, all of them have to be about group by */
function check(sql, expected, setting = "error", level = "error") {
    let errors;
    try {
        errors = compile(sql, setting);
    } catch (e) {
        errors = [e.stack];
    }
    if (errors.length == expected && errors.every(e => e.startsWith(level + ": ") && e.includes("GROUP BY"))) {
        passed++;
    } else {
        failed++;
        console.log(`FAILED: ${sql}\n    expected: ${expected} error(s)\n    actual:   ${JSON.stringify(errors)}`);
    }
}

/** expected: parts of the expected error messages */
function checkErrors(sql, expected) {
    let errors;
    try {
        errors = compile(sql, "error");
    } catch (e) {
        errors = [e.stack];
    }
    if (errors.length == expected.length && expected.every((text, i) => errors[i].includes(text))) {
        passed++;
    } else {
        failed++;
        console.log(`FAILED: ${sql}\n    expected: ${JSON.stringify(expected)}\n    actual:   ${JSON.stringify(errors)}`);
    }
}

// aggregate functions without group by
check("select count(A), B from tableXY", 1);
check("select B, count(*) from tableXY;", 1);
check("select count(A), B as x from tableXY;", 1);
check("select count(A), t.B from tableXY t;", 1);
check("select count(A), (B) from tableXY;", 1);
check("select count(A), upper(B) from tableXY;", 1);
check("select count(A), concat(B, 'x') from tableXY;", 1);
check("select count(A), C + 1 from tableXY;", 1);
check("select count(A) + C from tableXY;", 1);
check("select count(A), * from tableXY;", 1);
check("select count(A), B, C from tableXY;", 2);
check("select count(A), max(C) - min(C), round(avg(C)), 1, 'x' from tableXY;", 0);
check("select B, C + 1 from tableXY;", 0);
check("select B, (select max(A) from tableXY) from tableXY;", 0);
check("select B, (select max(o.E) - t.C from other o) from tableXY t;", 0);
check("select B from tableXY where A = (select max(A) from tableXY);", 0);

// group by
check("select count(A), B from tableXY group by B", 0);
check("select count(A), b from tableXY group by tableXY.B;", 0);
check("select count(A), t.B from tableXY t group by B;", 0);
check("select count(A), C from tableXY group by B;", 1);
check("select count(A), B, C from tableXY group by B;", 1);
check("select count(A), B, C from tableXY group by B, C having count(*) > 1 order by B;", 0);
check("select count(A), upper(B), concat(B, 'x') from tableXY group by B;", 0);
check("select count(A), year(d) from tableXY group by year(d);", 0);
check("select count(A), month(d) from tableXY group by year(d);", 1);
check("select count(A), year(d) as jahr from tableXY group by jahr;", 0);
check("select count(A), C + 1 from tableXY group by (c + 1);", 0);
check("select count(A), C + 2 from tableXY group by C + 1;", 1);
check("select count(A), B as C from tableXY group by C;", 1);      // column C takes precedence over the alias
check("select count(A), B from tableXY group by 2;", 0);
check("select count(A), B from tableXY group by 1;", 1);
check("select * from tableXY group by B;", 1);
check("select * from other group by id, xy_id, E;", 0);
check("select B, count(*) from tableXY t join other o on t.id = o.xy_id group by t.B;", 0);
check("select B, E, count(*) from tableXY t join other o on t.id = o.xy_id group by t.B;", 1);

// union
check("select count(A), t.B from tableXY t group by t.B union select o.E, 'x' from other o;", 0);
check("select A, B from tableXY union select count(A), B from tableXY;", 1);

// an error in one statement doesn't hide the errors of the next one
check("select * from tableXY group by B; select count(A), B from tableXY;", 2);

// subqueries in the from clause
checkErrors("select B from (select B from tableXY) as x;", []);
checkErrors("select B from (select B from tableXY);", []);
checkErrors("select x.B, X.b from (select t.B from tableXY t) as x;", []);
checkErrors("select B from (select (B) from tableXY) as x;", []);
checkErrors("select B from (select B as B from tableXY) as x;", []);
checkErrors("select n + 1, x.n from (select A as n from tableXY) as x where n > 1;", []);
checkErrors("select * from (select count(*) from tableXY) as x;", []);
checkErrors("select max(n) from (select B, count(*) as n from tableXY group by B) as x;", []);
checkErrors("select A from (select * from tableXY) as x;", []);
checkErrors("select B from (select B from (select B from tableXY) as x) as y;", []);
checkErrors("select B from (select B from tableXY union select B from tableXY) as x;", []);
checkErrors("select x.B, o.E from (select id, B from tableXY) as x join other o on x.id = o.xy_id;", []);
checkErrors("select x.id, y.id from (select id from tableXY) as x join (select id from other) as y on x.id = y.id;", []);
checkErrors("select id from (select id from tableXY) as x join other o on x.id = o.xy_id;", ["nicht eindeutig"]);
checkErrors("select A from (select B from tableXY) as x;", ["Der Bezeichner A ist an dieser Stelle nicht bekannt"]);
checkErrors("select x.A from (select B from tableXY) as x;", ["hat keine Spalte mit dem Bezeichner A"]);
checkErrors("select tableXY.B from (select B from tableXY) as x;", ["Die Tabelle tableXY kann nicht gefunden werden"]);
checkErrors("select z from (select z from tableXY) as x;", ["Der Bezeichner z ist an dieser Stelle nicht bekannt"]);
check("select count(A), B from (select A, B from tableXY) as x;", 1);
check("select count(A), B from (select A, B from tableXY) as x group by B;", 0);
check("select count(A), x.B from (select A, B from tableXY) as x group by x.B;", 0);
check("select B from (select B from tableXY) as x; select count(A), B from tableXY;", 1);
checkErrors("insert into other(id, xy_id, E) select id, A, C from (select id, A, C from tableXY) as x;", []);

// alias without as
checkErrors("select B from (select B from tableXY) x;", []);
checkErrors("select x.B, y.E from (select id, B from tableXY) x join (select xy_id, E from other) y on x.id = y.xy_id where y.E > 1;", []);
checkErrors("select x.B from (select B from tableXY) x, other o;", []);
checkErrors("select x.A from (select B from tableXY) x;", ["hat keine Spalte mit dem Bezeichner A"]);
check("select count(A), x.B from (select A, B from tableXY) x;", 1);

// subqueries after in
checkErrors("select A from tableXY where A in (select E from other);", []);
checkErrors("select A from tableXY where A not in (select max(E) from other);", []);
checkErrors("select A from tableXY where A in (select * from (select E from other) x);", []);
checkErrors("select A from tableXY where A in (select * from other);", ["genau eine Spalte"]);
checkErrors("select A from tableXY where A in (select id, E from other);", ["genau eine Spalte"]);
checkErrors("select A from tableXY where A in (select z from other);", ["Der Bezeichner z ist an dieser Stelle nicht bekannt"]);
checkErrors("select A from tableXY where A in (select * from z);", ["z ist nicht der Name einer Tabelle"]);
checkErrors("select A from tableXY where A in (select d from tableXY);", ["Der Datentyp der Ergebnisspalte der Unterabfrage ist date"]);
check("select A from tableXY where A in (select E from other); select count(A), B from tableXY;", 1);

// tables of subqueries aren't visible outside, but tables of the outer statement are visible inside
checkErrors("select A from tableXY where A in (select t.id from tableXY t join other o on t.id = o.xy_id) and id = 1;", []);
checkErrors("select A from tableXY where A in (select E from other) and E = 1;", ["Der Bezeichner E ist an dieser Stelle nicht bekannt"]);
checkErrors("select A from tableXY where A = (select max(E) from other) and E = 1;", ["Der Bezeichner E ist an dieser Stelle nicht bekannt"]);
checkErrors("select A from tableXY where A = (select max(E) from other) and other.E = 1;", ["Die Tabelle other kann nicht gefunden werden"]);
checkErrors("select (select max(E) from other), E from tableXY;", ["Der Bezeichner E ist an dieser Stelle nicht bekannt"]);
checkErrors("select (select max(E) from other where xy_id = t.id), t.B, id from tableXY t where C in (select E from other where xy_id = A);", []);
checkErrors("select A from tableXY where A in (select id from other where E in (select C from tableXY) and xy_id = 1) and C = 1;", []);
checkErrors("select A from tableXY where A in (select E from other union select id from other) and id = 1;", []);
checkErrors("delete from tableXY where A in (select t.id from tableXY t join other o on t.id = o.xy_id) and id = 1;", []);
checkErrors("update tableXY set A = (select max(E) from other), C = A + 1 where A in (select E from other) and id = 1;", []);
checkErrors("insert into other(E) select A from tableXY; select A from other;", ["Der Bezeichner A ist an dieser Stelle nicht bekannt"]);

// aliases with the name of a column
checkErrors("select sum(dauer) as dauer from zeit where dauer is not null;", []);
checkErrors("select upper(B) as B, B, id as id from tableXY where B = 'x' and id > 1;", []);
checkErrors("select upper(B) as x from tableXY where x = 'X';", []);
checkErrors("select t.id as id from tableXY t join other o on t.id = o.xy_id where id = 1;", ["nicht eindeutig"]);
check("select count(A) as A, B as B from tableXY where A > 1 group by B;", 0);

// insert ... select: only columns of the tables in the from clause are visible
checkErrors("insert into other(E) select B from other;", ["Der Bezeichner B ist an dieser Stelle nicht bekannt"]);
checkErrors("insert into other(E) select E from tableXY;", ["Der Bezeichner E ist an dieser Stelle nicht bekannt"]);
checkErrors("insert into other(E) select A from tableXY where xy_id = 1;", ["Der Bezeichner xy_id ist an dieser Stelle nicht bekannt"]);
checkErrors("insert into other(E) select A from tableXY where other.E = 1;", ["Die Tabelle other kann nicht gefunden werden"]);
checkErrors("insert into other(xy_id, E) select id, A from tableXY where C in (select E from other);", []);
checkErrors("insert into other(xy_id, E) select xy_id, E from other union select id, C from tableXY;", []);
checkErrors("insert into other(xy_id, E) select id, d from tableXY;", ["Der Datentyp date"]);
checkErrors("insert into z select E from tableXY;", ["Die Tabelle z gibt es nicht", "Der Bezeichner E ist an dieser Stelle nicht bekannt"]);

// select without from: columns of all tables are accepted
checkErrors("select A;", []);
checkErrors("select A, id, tableXY.B, other.E + 1, upper(B), sum(E), alter;", []);
checkErrors("select A, z;", ["Der Bezeichner z ist an dieser Stelle nicht bekannt"]);
checkErrors("select other.A;", ["Die Tabelle other kann nicht gefunden werden"]);
checkErrors("insert into other(E) select A;", []);
checkErrors("insert into other(xy_id, E) select id, C;", []);
checkErrors("select B from tableXY where A = (select max(E));", []);
checkErrors("select B from tableXY where A in (select 1) and C = (select max(z));", ["Der Bezeichner z ist an dieser Stelle nicht bekannt"]);
checkErrors("select E, (select max(A) from tableXY where C = xy_id);", []);
checkErrors("select A; select E from tableXY;", ["Der Bezeichner E ist an dieser Stelle nicht bekannt"]);

// delete and update: only columns of the given table are visible
checkErrors("delete from tableXY where E = 1;", ["Der Bezeichner E ist an dieser Stelle nicht bekannt"]);
checkErrors("delete from tableXY where other.E = 1;", ["Die Tabelle other kann nicht gefunden werden"]);
checkErrors("delete from tableXY where A in (select E from other) and E = 1;", ["Der Bezeichner E ist an dieser Stelle nicht bekannt"]);
checkErrors("delete from TABLExy where a = 1 and tableXY.id = 2 and B = 'x';", []);
checkErrors("delete from tableXY where A in (select E from other where xy_id = tableXY.id and C = 1);", []);
checkErrors("delete from tableXY;", ["warning: Ohne where-Teil"]);
checkErrors("delete from z where E = 1;", ["Die Tabelle z ist nicht bekannt"]);
checkErrors("update tableXY set A = E;", ["warning: Ohne where-Teil", "Der Bezeichner E ist an dieser Stelle nicht bekannt"]);
checkErrors("update tableXY set A = E where id = 1;", ["Der Bezeichner E ist an dieser Stelle nicht bekannt"]);
checkErrors("update tableXY set A = C + 1, B = 'x' where E = 1;", ["Der Bezeichner E ist an dieser Stelle nicht bekannt"]);
checkErrors("update tableXY set A = C + 1, B = 'x' where id = 1 and tableXY.C > 2;", []);
checkErrors("update tableXY set E = 1 where id = 1;", ["E ist kein Bezeichner einer Spalte der Tabelle tableXY"]);
checkErrors("update tableXY set A = (select max(E) from other where xy_id = tableXY.id) where id = 1;", []);

// sums of time values
let db = createDb(SQL, undefined);
db.exec(`create table zeit(id integer primary key, B text, "alter" integer, dauer time);
    insert into zeit values (1, 'x', 5, '01:30:00'), (2, 'x', 6, '00:45:30'), (3, 'y', 7, '10:00:00'), (4, 'y', 8, '20:00:00'), (5, 'z', 9, null), (6, 'x', 6, '00:45:30');`);

/** Compiles and executes sql in the same way as the SQL-IDE, returns column names and records of the last select statement */
function execute(sql) {
    let module = compileModule(sql, "error");
    let errors = module.errors.flat();
    if (errors.length > 0) return errors.map(e => e.text);
    let lines = sql.split("\n");
    let offset = (p) => lines.slice(0, p.line - 1).reduce((sum, line) => sum + line.length + 1, 0) + p.column - 1;
    let result = null;
    for (let statement of module.sqlStatements) {
        statement.sql = sql.substring(offset(statement.from), offset(statement.to));
        if (statement.ast.type == TokenType.keywordSelect) {
            let r = db.exec(translateQuery(statement))[0];
            result = [r?.columns, ...(r?.values ?? [])];
        } else {
            let cleaned = new StatementCleaner().clean(statement);
            if (getOriginalStatement(cleaned).replace(/;$/, "") != statement.sql.replace(/;$/, "")) return "wrong original statement: " + cleaned;
            db.exec(cleaned);
        }
    }
    return result;
}

function checkResult(sql, ...expected) {
    let actual;
    try {
        actual = execute(sql);
    } catch (e) {
        actual = e.stack;
    }
    if (JSON.stringify(actual) == JSON.stringify(expected)) {
        passed++;
    } else {
        failed++;
        console.log(`FAILED: ${sql}\n    expected: ${JSON.stringify(expected)}\n    actual:   ${JSON.stringify(actual)}`);
    }
}

checkResult("select sum(dauer) from zeit where B = 'x';", ["sum(dauer)"], ["03:01:00"]);
checkResult("select B, sum(dauer) as summe from zeit group by B order by B", ["B", "summe"], ["x", "03:01:00"], ["y", "30:00:00"], ["z", null]);
checkResult("select SUM ( distinct z.dauer ) from zeit z where z.B = 'x';", ["SUM ( distinct z.dauer )"], ["02:15:30"]);
checkResult("select sum(dauer) from zeit where id > 99;", ["sum(dauer)"], [null]);
checkResult("select sum(`dauer`), sum(\"dauer\"), sum((dauer)) from zeit where id = 1;", ["sum(`dauer`)", 'sum("dauer")', "sum((dauer))"], ["01:30:00", "01:30:00", "01:30:00"]);
checkResult("select B, -- ü (\n  /* sum(dauer) */ sum(dauer /* ) */) -- Summe\n  , sum(alter)\nfrom zeit\ngroup by B having sum(dauer) > '10:00:00'",
    ["B", "sum(dauer /* ) */)", "sum(`alter`)"], ["y", "30:00:00", 15]);
checkResult("select B from zeit where dauer is not null group by B order by sum(dauer) desc;", ["B"], ["y"], ["x"]);
checkResult("select B, sum(dauer) as dauer from zeit group by B order by sum(dauer);", ["B", "dauer"], ["z", null], ["x", "03:01:00"], ["y", "30:00:00"]);
checkResult("select sum(s) from (select B, sum(dauer) as s from zeit group by B) x;", ["sum(s)"], ["33:01:00"]);
checkResult("select id, (select sum(dauer) from zeit) from zeit where id = 1", ["id", "(select sum(dauer) from zeit)"], [1, "33:01:00"]);
checkResult("select concat('Summe: ', sum(dauer)), max(dauer), count(dauer) from zeit where B = 'x';",
    ["concat('Summe: ', sum(dauer))", "max(dauer)", "count(dauer)"], ["Summe: 03:01:00", "01:30:00", 3]);
checkResult("select id from zeit where dauer = (select sum(dauer) from zeit where id = 3);", ["id"], [3]);
checkResult("select 1 from zeit where id = 1 union select sum(dauer) from zeit;", ["1"], [1], ["33:01:00"]);
checkResult("select sum(alter), sum(id + 0.5) from zeit where id < 3; ", ["sum(`alter`)", "sum(id + 0.5)"], [11, 4]);
checkResult("select id from zeit where id = 2; select sum(dauer) from zeit where id < 3;", ["sum(dauer)"], ["02:15:30"]);

// views and other statements are stored
// (the compiler doesn't know the view, therefore its records are read directly)
execute("create view v as select B, sum(dauer), sum(alter) as a from zeit group by B;");
let view = JSON.stringify(db.exec("select * from v where B = 'y'")[0]);
if (view == '{"columns":["B","sum(dauer)","a"],"values":[["y","30:00:00",15]]}') {
    passed++;
} else {
    failed++;
    console.log("FAILED: create view\n    actual: " + view);
}
execute("update zeit set dauer = (select sum(dauer) from zeit where B = 'x') where id = 5;");
execute("insert into zeit(id, dauer) select 7, sum(dauer) from zeit where id < 3;");
checkResult("select id, dauer from zeit where id in (5, 7);", ["id", "dauer"], [5, "03:01:00"], [7, "02:15:30"]);

checkErrors("select sum(B) from zeit;", ["keine passende Methode"]);
checkErrors("select sum(d) from tableXY;", ["keine passende Methode"]);
checkErrors("select sum(*) from tableXY;", ["keine passende Methode"]);
checkErrors("select max(A in (1, 2)) from tableXY;", []);
checkErrors("select B from tableXY group by B having foo(*) > 1 order by foo(z);",
    ["Die Funktion foo ist nicht bekannt", "Der Bezeichner z ist an dieser Stelle nicht bekannt", "Die Funktion foo ist nicht bekannt"]);

// setting compiler.errors.correctGroupByAttributes
check("select count(A), B from tableXY;", 1, "warning", "warning");
check("select count(A), B from tableXY;", 0, "none");

console.log(`${passed} checks passed, ${failed} failed`);
await server.close();
process.exit(failed > 0 ? 1 : 0);
