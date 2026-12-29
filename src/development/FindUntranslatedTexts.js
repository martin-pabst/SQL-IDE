// Finds texts in the source code which are not (completely) translated:
//  - calls of lm(...)/le(...) without a text for each of the languages de, en and fr
//  - strings outside of lm/le which look like a text for the user. This is a heuristic, so expect false positives.
//
// Usage (from the repository root):
//   node src/development/FindUntranslatedTexts.js            all findings
//   node src/development/FindUntranslatedTexts.js missing    only incomplete lm/le calls (exit code 1 if there are any)

import fs from 'node:fs';
import path from 'node:path';
import { parseSync } from 'vite';

const LANGUAGES = ['de', 'en', 'fr'];
const ROOT = 'src';
const SKIP_FILES = /ProjectExplorerOld\.ts$|\.d\.ts$/;
/** functions and methods whose string arguments are never shown to the user */
const SKIP_CALLS = new Set(['addClass', 'removeClass', 'toggleClass', 'hasClass', 'find', 'trigger', 'on', 'off', 'css', 'startsWith',
    'endsWith', 'indexOf', 'includes', 'getAction', 'querySelector', 'querySelectorAll', 'getElementById', 'getElementsByClassName',
    'addEventListener', 'removeEventListener', 'createElement', 'createElementNS', 'setProperty', 'getPropertyValue', 'split',
    'log', 'warn', 'info', 'debug']);
const SKIP_NODES = new Set(['ImportDeclaration', 'ExportAllDeclaration', 'TSLiteralType', 'ImportExpression']);

const onlyMissing = process.argv[2] == 'missing';
let findings = 0;

function looksLikeText(text) {
    if (/[äöüÄÖÜß]/.test(text)) return true;
    const attributes = [...text.matchAll(/(?:title|placeholder|alt)\s*=\s*["']([^"']*)/g)].map(m => m[1]);
    const withoutTags = text.replace(/<[^>]*>?/g, ' ').replace(/^[^<]*>/, ' ');
    return [...attributes, withoutTags].some(t =>
        /[A-Za-z]{2,}[ :,.!?]+[A-Za-z]{2,}|(^|\s)[A-Z][a-z]{2,}|[a-z]{2,}(\.\.\.|:\s*$|!)/.test(t)
        && !/^[\w-]+(\s*:\s*[^:;]+;?)+$/.test(t.trim()));
}

function check(file) {
    const code = fs.readFileSync(file, 'utf8');
    const { program, errors } = parseSync(file, code);
    if (errors.length > 0) throw new Error(file + ': ' + errors[0].message);

    const report = (node, prefix = '') => {
        const line = code.substring(0, node.start).split('\n').length;
        console.log(`${file.replaceAll('\\', '/')}:${line}: ${prefix}${code.substring(node.start, node.end).replace(/\s+/g, ' ').substring(0, 300)}`);
        findings++;
    };

    const visit = (node) => {
        if (node == null || typeof node != 'object') return;
        if (Array.isArray(node)) return node.forEach(visit);
        if (SKIP_NODES.has(node.type)) return;

        if (node.type == 'CallExpression') {
            const name = node.callee.name ?? node.callee.property?.name;
            const map = node.arguments[0];
            if (['lm', 'le', 'lInterval'].includes(name) && map?.type == 'ObjectExpression') {
                const keys = map.properties.map(p => p.key?.value ?? p.key?.name);
                const missing = LANGUAGES.filter(language => !keys.includes(language));
                if (missing.length > 0) report(node, `MISSING ${missing.join(',')}: `);
                return;
            }
            if (SKIP_CALLS.has(name)) {
                visit(node.callee);
                node.arguments.filter(a => !['Literal', 'TemplateLiteral', 'BinaryExpression'].includes(a.type)).forEach(visit);
                return;
            }
        }

        if (!onlyMissing) {
            if (node.type == 'Literal' && typeof node.value == 'string' && looksLikeText(node.value)) report(node);
            if (node.type == 'TemplateLiteral' && looksLikeText(node.quasis.map(q => q.value.cooked).join('§'))) report(node);
        }

        for (const key in node) if (key != 'type') visit(node[key]);
    };
    visit(program);
}

for (const file of fs.readdirSync(ROOT, { recursive: true })) {
    if (file.endsWith('.ts') && !SKIP_FILES.test(file)) check(path.join(ROOT, file));
}
console.log(findings + ' findings');
if (onlyMissing && findings > 0) process.exitCode = 1;
