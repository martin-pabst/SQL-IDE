import * as monaco from 'monaco-editor'

/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
export function defineVscSQL() {
    monaco.languages.register({
        id: 'vscSQL',
        extensions: ['.sql'],
        //  mimetypes: ["text/x-java-source", "text/x-java"]  
    });

    let conf: monaco.languages.LanguageConfiguration = {
        onEnterRules: [
            {
                // e.g. /** | */
                beforeText: /^\s*\/\*\*(?!\/)([^\*]|\*(?!\/))*$/,
                afterText: /^\s*\*\/$/,
                action: { indentAction: monaco.languages.IndentAction.IndentOutdent, appendText: ' * ' }
            },
            {
                // e.g. /** ...|
                beforeText: /^\s*\/\*\*(?!\/)([^\*]|\*(?!\/))*$/,
                action: { indentAction: monaco.languages.IndentAction.None, appendText: ' * ' }
            },
            {
                // e.g.  * ...|
                beforeText: /^(\t|(\ \ ))*\ \*(\ ([^\*]|\*(?!\/))*)?$/,
                action: { indentAction: monaco.languages.IndentAction.None, appendText: '* ' }
            },
            {
                // e.g.  */|
                beforeText: /^(\t|(\ \ ))*\ \*\/\s*$/,
                action: { indentAction: monaco.languages.IndentAction.None, removeText: 1 }
            },
            {
                // e.g.  *-----*/|
                beforeText: /^(\t|(\ \ ))*\ \*[^/]*\*\/\s*$/,
                action: { indentAction: monaco.languages.IndentAction.None, removeText: 1 }
            }
        ],
        comments: {
            lineComment: '--',
            blockComment: ['/*', '*/'],
        },
        brackets: [
            ['{', '}'],
            ['[', ']'],
            ['(', ')']
        ],
        autoClosingPairs: [
            { open: '{', close: '}' },
            { open: '[', close: ']' },
            { open: '(', close: ')' },
            { open: '"', close: '"' },
            { open: '\'', close: '\'' },
        ],
        surroundingPairs: [
            { open: '{', close: '}' },
            { open: '[', close: ']' },
            { open: '(', close: ')' },
            { open: '"', close: '"' },
            { open: '\'', close: '\'' },
        ]
    };
    let language = {

        defaultToken: '',
        tokenPostfix: '.sql',
        ignoreCase: true,
        brackets: [
            { open: '[', close: ']', token: 'delimiter.square' },
            { open: '(', close: ')', token: 'delimiter.parenthesis' }
        ],
        escapes: /\\(?:[abfnrtv\\"'])/,
        keywords: [
            "ABORT", "ACTION", "ADD", "AFTER", "ALL", 
            //"ALTER", <-- see [/alter(?=...)/, ... below
            "ANALYZE", "AND", "AS", "ASC", "ATTACH", "AUTOINCREMENT", "BEFORE",
            "BEGIN", "BETWEEN", "BY", "CASCADE", "CASE", "CAST", "CHECK", "COLLATE", "COLUMN", "COMMIT", "CONFLICT", "CONSTRAINT",
            "CREATE", "CROSS", "CURRENT_DATE", "CURRENT_TIME", "CURRENT_TIMESTAMP", "DATABASE", "DEFAULT", "DEFERRABLE", "DEFERRED",
            "DELETE", "DESC", "DETACH", "DISTINCT", "DROP", "EACH", "ELSE", "END", "ESCAPE", "EXCEPT", "EXCLUSIVE", "EXISTS", "EXPLAIN",
            "FAIL", "FOR", "FOREIGN", "FROM", "FULL", "GLOB", "GROUP", "HAVING", "IF", "IGNORE", "IMMEDIATE", "IN", "INDEX", "INDEXED",
            "INITIALLY", "INNER", "INSERT", "INSTEAD", "INTERSECT", "INTO", "IS", "ISNULL", "JOIN", "KEY", "LEFT", "LIKE", "LIMIT", "MATCH", "MODIFY",
            "NATURAL", "NO", "NOT", "NOTNULL", "NULL", "OF", "OFFSET", "ON", "OR", "ORDER", "OUTER", "PLAN", "PRAGMA", "PRIMARY", "QUERY",
            "RAISE", "RECURSIVE", "REFERENCES", "REGEXP", "REINDEX", "RELEASE", "RENAME", "REPLACE", "RESTRICT", "RIGHT", "ROLLBACK", "ROW",
            "SAVEPOINT", "SELECT", "SET", "TABLE", "TEMP", "TEMPORARY", "THEN", "TO", "TRANSACTION", "TRIGGER", "UNION", "UNIQUE", "UPDATE",
            "USING", "OVER", "PARTITION", "FILTER", "WINDOW", "TRUNCATE", "VACUUM", "VALUES", "VIEW", "VIRTUAL", "WHEN", "WHERE", "WITH", "WITHOUT", "ENGINE", "CHARSET"
        ],
        operators: [
            "AND", "BETWEEN", "IN", "LIKE", "NOT", "OR", "IS", "NULL", "INTERSECT", "UNION", "INNER", "JOIN", "LEFT", "OUTER", "RIGHT"
        ],
        // all methods of SQLMethods.ts and some others of SQLite
        builtinFunctions: [
            "abs", "acos", "asin", "atan", "atan2", "avg", "cast", "ceil", "ceiling", "changes", "char", "char_length",
            "character_length", "coalesce", "concat", "concat_ws", "cos", "count", "cume_dist", "curdate",
            "current_date", "current_time", "current_timestamp", "curtime", "date", "datediff", "datetime", "day",
            "dayofweek", "degrees", "dense_rank", "exp", "extract", "first_value", "floor", "format", "glob", "greatest",
            "group_concat", "hex", "hour", "if", "ifnull", "iif", "instr", "json", "json_array", "json_array_length",
            "json_extract", "json_group_array", "json_group_object", "json_object", "json_type", "json_valid",
            "julianday", "lag", "last_insert_rowid", "last_value", "lcase", "lead", "least", "left", "length", "like",
            "likelihood", "likely", "ln", "log", "log10", "log2", "lower", "lpad", "ltrim", "max", "min", "minute",
            "mod", "month", "now", "nth_value", "ntile", "nullif", "percent_rank", "pi", "position", "pow", "power",
            "printf", "quote", "radians", "random", "randomblob", "rank", "repeat", "replace", "reverse", "right",
            "round", "row_number", "rpad", "rtrim", "sec_to_time", "second", "sign", "sin", "soundex", "sqlite_version",
            "sqrt", "strftime", "string_agg", "substr", "substring", "sum", "tan", "time", "time_to_sec", "timediff",
            "total", "total_changes", "trim", "trunc", "truncate", "typeof", "ucase", "unicode", "unixepoch", "unlikely",
            "upper", "weekday", "year", "zeroblob"
        ],
        builtinVariables: [
            // NOT SUPPORTED
        ],
        pseudoColumns: [
            // NOT SUPPORTED
        ],
        tokenizer: {
            root: [
                { include: '@comments' },
                // "Alter" is the german word for "age" and often used as column identifier
                [/alter(?=\s+(table|column)\b|\s+\S+\s+(set|drop|type)\b)/, 'keyword'],
                { include: '@whitespace' },
                { include: '@pseudoColumns' },
                { include: '@numbers' },
                { include: '@strings' },
                { include: '@complexIdentifiers' },
                { include: '@scopes' },
                [/[;,.]/, 'delimiter'],
                [/[()]/, '@brackets'],
                [/[a-z_$äöü][\w$äöüßÄÖÜ]*(?=\()/, {
                    cases: {
                        '@builtinFunctions': 'functions',
                        '@keywords': 'keyword',
                        '@default': 'identifier'
                    }
                }],
                [/[\w@#$]+/, {
                    cases: {
                        '@keywords': 'keyword',
                        '@operators': 'operator',
                        '@builtinVariables': 'predefined',
                        // '@builtinFunctions': 'functions',
                        '@default': 'identifier'
                    }
                }],
                [/[<>=!%&+\-*/|~^]/, 'operator'],
            ],
            whitespace: [
                [/\s+/, 'white']
            ],
            comments: [
                [/--+.*/, 'comment'],
                [/\/\*/, { token: 'comment.quote', next: '@comment' }]
            ],
            comment: [
                [/[^*/]+/, 'comment'],
                // Not supporting nested comments, as nested comments seem to not be standard?
                // i.e. http://stackoverflow.com/questions/728172/are-there-multiline-comment-delimiters-in-sql-that-are-vendor-agnostic
                // [/\/\*/, { token: 'comment.quote', next: '@push' }],    // nested comment not allowed :-(
                [/\*\//, { token: 'comment.quote', next: '@pop' }],
                [/./, 'comment']
            ],
            pseudoColumns: [
                [/[$][A-Za-z_][\w@#$]*/, {
                    cases: {
                        '@pseudoColumns': 'predefined',
                        '@default': 'identifier'
                    }
                }],
            ],
            numbers: [
                [/0[xX][0-9a-fA-F]*/, 'number'],
                [/[$][+-]*\d*(\.\d*)?/, 'number'],
                [/((\d+(\.\d*)?)|(\.\d+))([eE][\-+]?\d+)?/, 'number']
            ],
            strings: [
                [/'/, { token: 'string', next: '@string' }],
            ],
            string: [
                [/[^\\']+/, 'string'],
                [/\\./, 'string.escape.invalid'],
                [/''/, 'string'],
                [/'/, { token: 'string', next: '@pop' }]
            ],
            complexIdentifiers: [
                [/"/, { token: 'identifier.quote', next: '@quotedIdentifier' }]
            ],
            quotedIdentifier: [
                [/[^"]+/, 'identifier'],
                [/""/, 'identifier'],
                [/"/, { token: 'identifier.quote', next: '@pop' }]
            ],
            scopes: [
                // NOT SUPPORTED
            ]
        }



    };

    //@ts-ignore
    monaco.languages.setLanguageConfiguration('vscSQL', conf);
    //@ts-ignore
    monaco.languages.setMonarchTokensProvider('vscSQL', language);



}