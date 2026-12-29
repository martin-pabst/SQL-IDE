// Regression test for the check of selected columns against the group by clause (see SymbolResolver.checkColumnsAgainstGroupBy)
// and for subqueries in the from clause.
//
// Usage (from the repository root):
//   node src/development/GroupByTest.js

import { createServer } from 'vite';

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
const { Lexer } = await load('lexer/Lexer.ts');
const { Parser } = await load('parser/Parser.ts');
const { Module } = await load('parser/Module.ts');
const { SymbolResolver } = await load('parser/SymbolResolver.ts');

const column = (name, type) => ({ name: name, completeTypeSQL: type, isPrimaryKey: name == "id" });
const databaseTool = {
    databaseStructure: {
        tables: [
            { name: "tableXY", type: "table", size: 0, columns: [column("id", "integer"), column("A", "integer"), column("B", "text"), column("C", "integer"), column("d", "date")] },
            { name: "other", type: "table", size: 0, columns: [column("id", "integer"), column("xy_id", "integer"), column("E", "integer")] }
        ]
    }
};

/** Returns the errors of the compiler, each one with its level */
function compile(sql, setting) {
    let main = { getSettings: () => ({ getValue: () => setting }), getSemicolonAngel: () => ({ register() { } }) };
    let module = new Module(null, main);
    module.main = main;
    module.clear();
    let lexed = new Lexer().lex(sql);
    module.errors[0] = lexed.errors;
    module.tokenList = lexed.tokens;
    new Parser().parse(module);
    new SymbolResolver(databaseTool, main.getSettings()).start(module);
    return module.errors.flat().map(e => e.level + ": " + e.text);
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

// setting compiler.errors.correctGroupByAttributes
check("select count(A), B from tableXY;", 1, "warning", "warning");
check("select count(A), B from tableXY;", 0, "none");

console.log(`${passed} checks passed, ${failed} failed`);
await server.close();
process.exit(failed > 0 ? 1 : 0);
