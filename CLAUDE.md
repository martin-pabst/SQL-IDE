# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SQL-IDE is a browser-based SQL learning environment (SQL counterpart of the Java [Online-IDE](https://github.com/martin-pabst/Online-IDE)). SQLite runs in the browser via sql.js (WASM). User SQL is **not** passed straight to SQLite: a custom compiler first lexes/parses/type-checks it to enforce strict, standard-like typing, produce friendlier error messages, accept much MySQL syntax (so MySQL dumps import), and feed context-sensitive editor help.

This repo contains only the TypeScript client. The full IDE talks to the shared Online-IDE Java backend (not in this repo) under `/servlet/...`. The embedded version needs no server. Class/user/exam administration is a separate external app: `MainMenu` and `TeacherExplorer` open it with a single-use session token: in production (`main.isProduction`, set from the login response) at `teacherbackend.<current domain>`, otherwise at `http://localhost:3001`.

## Commands

```bash
npm run dev            # Vite dev server on http://localhost:4000 (--host); /servlet and /servlet/pushWebsocket proxied to localhost:5500
npm run build          # tsc type check + build full IDE (dist/) + build embedded version (dist-embedded/)
npm run build-ide      # tsc + full IDE only
npm run build-embedded # tsc + embedded only (vite.config-embedded.ts)
npx tsc                # type check only (noEmit is set in tsconfig.json)
```

- There is no linter and no general test suite. `node src/development/AlterTableTest.js` is a regression test for `alter table` and for `alter` as identifier. It runs lexer, parser, translation and sql.js in Node.js, without a browser. `node src/development/GroupByTest.js` tests the check of selected columns against `group by`, subqueries, the visibility of columns and sums of time values in the same way. `node src/development/CompilerTest.js` contains the examples of `documentation/claude-tasks/bug-hunting.md`: supported syntax, messages, translated SQL and the MySQL import. Run all three after changes of the compiler.
- Dev pages: `/` = full IDE (needs the backend running on :5500 to log in); `/embedded.html` = embedded demo (works standalone). `.vscode/launch.json` has Chrome debug configs for both.
- `npm run deploy` (`src/development/ZipAndUpload.js`) uploads `dist/` to the production server over SSH using keys in the git-ignored `intern/` folder. Never run it unless explicitly asked.
- `npm run build_tools` is stale: `tsconfig_development-tools.json` does not exist.

## Architecture

### Entry points and the `MainBase` abstraction
- `index.html` → `src/client/main/IDEStarter.ts` → `Main` (full IDE: login, workspaces, server sync, teacher features)
- `embedded.html` → `src/client/embedded/EmbeddedStarter.ts` → one `MainEmbedded` per `.sql-online` div; per-instance config comes from the `data-sql-online` attribute (`databaseURL`, `enableFileAccess`, `withFileList`, `language`, ...)

`Main` and `MainEmbedded` both implement the `MainBase` interface (`src/client/main/MainBase.ts`). Shared components (compiler, editor, `DatabaseTool`, `ResultsetPresenter`, `DatabaseExplorer`, ...) depend only on `MainBase` and use `isEmbedded()` where behavior differs. If you add a method to `MainBase`, implement it in both classes.

The two Vite configs share `vite.config-common.ts`, which injects the `APP_VERSION`/`BUILD_DATE` globals and drops `DEBUG:` labeled statements in builds. The embedded build emits fixed file names (`sql-ide-embedded.js` / `.css`) with `base: ''`, so other sites can host and include it (see `public/includeIDE.js`).

### Compiler (`src/client/compiler/`)
`Compiler.compile(moduleStore)` runs three passes over every `Module` (one `Module` per editor file):
1. `Lexer` → tokens (+ bracket errors)
2. `Parser` (statements) extends `QueryParser` (select statements and terms) extends `TokenReader` → AST (`AST.ts`) and `SQLStatement`s. A token which doesn't fit makes the whole statement erroneous (`hasSyntaxErrors`), so that a statement is never executed in a truncated form.
3. `SymbolResolver` (statements) extends `QueryResolver` (select statements and terms) → resolves tables/columns against the **live database schema** (`DatabaseTool.databaseStructure`) and tables created by preceding statements, and checks types (`SQLTypes.ts`, `SQLMethods.ts`). `GroupByChecker` checks the columns against `group by`. Each term must be resolved exactly once, because the translation is collected on the way.

Levels of messages: `error` (red) blocks the statement. `warning` (yellow) is for SQL which SQLite executes but which isn't valid in the SQL standard or probably a mistake (`aktiv = 1`, `delete` without `where`); it can be started. Valid standard SQL must not be reported. Comparisons between text and number are errors on purpose.

`Main.startTimer()` calls `compileIfDirty()` every 500 ms. Errors go to `ErrorManager` → Monaco markers. `SemicolonAngel` tracks and inserts missing semicolons. The `Module`'s symbol tables and identifier positions back the Monaco providers (`MyCompletionItemProvider`, `MyHoverProvider`, `MySignatureHelpProvider`, `MyReferenceProvider`, `MyCodeActionProvider`). These are registered in `main/gui/Editor.ts` for the custom language id `vscSQL`, which is defined in `VSCSql.ts`.

### Execution path
Ctrl+Enter → `ResultsetPresenter.executeSelectedStatements()`:
- Only the **last** SELECT is actually executed. If it has no `LIMIT`, `limit 100000` is appended.
- Statements with errors aren't executed (`isExecutable`), the others of the selection are. If the selection contains `rollback`, nothing is executed, because each statement is stored at once.
- What SQLite doesn't understand is translated by `StatementEdits` (`StatementTranslator.ts`): parser and resolver collect punctual changes, the rest of the user's text stays as it is. Select statements use `translateQuery`, modifying ones `translateStatement`.
- `create table` and long `insert` statements are rewritten by `StatementCleaner` (MySQL → SQLite-compatible CREATE TABLE, batched INSERTs). `MySqlImporter` uses the same cleaner, with `new Lexer(true)` and `new Parser(true)` for syntax which only occurs in dumps, and reports what it couldn't import.
- `ALTER TABLE` is translated by `AlterTableTranslator`. What SQLite can't do itself becomes a script that rebuilds the table (`SQLiteTableDefinition` splits the CREATE TABLE text and keeps unchanged parts literally). Such scripts are stored as one statement. They start with `/*SQL-IDE:atomic ...*/` followed by the original statement as comment, and `executeSQL` in `AtomicScript.ts` runs them in a transaction with foreign keys off. The format must stay backwards compatible because stored scripts are replayed on every load. Details: `documentation/claude-tasks/alter_table.md`.
- `sum(a)` with an operand of type `time` is translated to `sec_to_time(sum(time_to_sec(a)))`, because SQLite stores times as text. Functions which SQLite doesn't have (these two, `year`, `datediff`, `left`, ...) are registered in `src/client/sqljs-worker/SQLFunctions.ts`. They occur in stored statements, so never remove them or make them stricter (this applies to `isDate`, too).
- `DatabaseTool` (`src/client/sqljs-worker/DatabaseTools.ts`) posts queries to the sql.js Web Worker (`sqljsWorker.ts`) and matches replies to callbacks by query id. When `window.jo_doc` is set (embedded in a cross-origin iframe, where workers are blocked), `WorkerSim` runs sql.js on the main thread instead.

### Database persistence model
A database (`WDatabase`) is **a template binary dump plus an ordered list of modifying SQL statements plus a version number**. The live SQLite instance is always rebuilt with `DatabaseTool.initializeWorker(templateDump, statements)`.
- **Full IDE:** templates are fetched from the server (zip/pako-compressed), cached via the browser Cache API (`CacheManager`), and replayed with the statements. After execution, successful modifying statements go to the server via `NetworkManager.AddDatabaseStatements`. If the server returns `statements_before` (someone else wrote concurrently), the client fetches all statements, resets, and replays from scratch. Rollback = asking the server to drop statements back to a version. `HistoryViewer` shows the write history.
- **Embedded:** the template comes from `databaseURL`. `WriteQueryManager` records write statements, and `EmbeddedIndexedDB` persists them and the files in the browser's IndexedDB.

**Templates** are databases with `published_to` > 0 (name and description are those of the database, the content is the dump uploaded last). "Datenbank → Freigaben bearbeiten..." (`main/gui/templates/EditTemplatesDialog.ts`, a `FullPageView`; `TemplateTreeEntries.ts` builds the contents of its treeviews) edits all own databases (published or not; a never uploaded one is uploaded when it is published), for school admins also the templates published to the whole school. Details: `documentation/claude-tasks/edit_templates.md`.

### Server communication (`src/client/communication/`)
- `AjaxHelper.ajax`/`ajaxAsync` prefix `servlet/` and attach the CSRF token as the `x-token-pm` header. Responses may rotate the token.
- All request/response types live in `Data.ts`.
- `NetworkManager` periodically sends dirty files/workspaces (`sendUpdates`) and wraps all workspace/database CRUD.
- `PushClientManager` gets server push over a WebSocket, falling back to long polling.

### Settings (`src/client/settings/`)
Settings resolve across scopes `user` / `class` / `school` / `default`. The lookup order depends on the key: most use `userClassSchoolDefault`, but some keys are listed in `SettingsStore.ts` as `classSchoolUserDefault`, so a teacher or school can override the user. `SettingsMetadata.ts` declares the nested group/setting tree that `SettingsGUI` renders (translated names, option values, optional `action` run on change). Read values via `main.getSettings()`.

### i18n
UI strings live in `*Messages.ts` classes as lazy functions:
```ts
static Settings = () => lm({ "de": "Einstellungen", "en": "Settings", "fr": "Paramètres" })
```
Call them (`MainMenuMessages.Settings()`) at render time so the current language applies. `lm`/`le` live in `src/tools/language/LanguageManager.ts`. German is the default language. New strings need `de`, `en` and `fr`. Maps with texts which are filled at module load need functions or getters as values, because the language isn't known at that time.

- **Full IDE:** the language is part of the user's gui state (`GuiState.language`, stored on the server in `sql_gui_state`). `LanguageManager` handles the flag button left of the user icon. A newly chosen language is saved at once but gets active with the next login. Therefore `Main.startupAfterLogin()` builds all panels after login: don't create GUI with texts before `languagemanager.initAfterLogin()`. The login page uses the language used last in this browser (localStorage), then the browser's language.
- **Texts in `index.html`:** attributes `data-lm`, `data-lm-title`, `data-lm-placeholder` with keys from `src/tools/language/StaticTexts.ts`.
- **Embedded:** configuration parameter `language` (`'de'`, `'en'` or `'fr'`, default `'de'`). It applies to all embedded IDEs of the page.
- `node src/development/FindUntranslatedTexts.js missing` lists `lm`/`le` calls without all three languages (exit code 1 if there are any). Without `missing` it lists strings which might be hard-coded texts (with many false positives).

### UI
jQuery and w2ui, plus custom components in `src/tools/` (`components/treeview`, `TabManager`, `GUIButton`, ...). CSS lives in `assets/css/` and is imported from the starter files. Sample databases for templates/embedded demos are in `public/assets/databases/`.

Dialogs which cover the whole page (new database, database settings, change password, edit templates) extend `FullPageView` (`main/gui/FullPageView.ts`): DOM built with `h()` from `tools/HtmlBuilder.ts`, styles in `assets/css/fullpageview.css`, closed via the browser history (pass follow-up work to `close(afterClose)`). Use it for new dialogs; `Dialog.ts` / `#dialog` is the older style.

Icons are CSS classes `img_<name>` in `assets/css/icons.css`. Each one shows `assets/icons/dark/<name>.svg`, or `assets/icons/light/<name>.svg` when `ThemeManager` has set `jo_theme-light` on `<html>`. Use only the plain class name in code (no `-dark` suffix). Every icon needs both SVG files and both CSS rules. To add an icon, put the dark SVG in `dark/` and run `node src/development/IconTool.js derive` to create the light one, then `node src/development/IconTool.js check`. Run `clean` after editing icons in Inkscape.

## Conventions and gotchas

- **Protected files**: teachers set `GUIFile.protection` (`w`: students can't edit, `r`: hidden from students) with the lock icon (`FileProtectionManager`, as in the Online-IDE). Code which shows text or positions has to check `file.isHiddenFromUser()`, code which changes files `file.isProtectedFromUser()`.
- Relative TS imports mostly use the `.js` extension (`import { Lexer } from "./lexer/Lexer.js"`). Follow the surrounding file.
- `tsconfig.json` has `strict: false`.
- `alter` (German for "age") is a common column name. The lexer treats it as a keyword only in front of `table`. Many other keywords (`start`, `comment`, `key`, `first`, ...) are allowed as identifiers, too. Those which are reserved in SQLite (`isReservedInSQLite` in `SQLQuoting.ts`) are put in backticks by `StatementEdits`, because SQLite turns an unknown `"alter"` into a string constant.
- Backslashes in string constants are escape characters as in MySQL, in the editor as well as in dumps.
- Compiler messages may contain text of the user's program: insert them into the DOM only with `messageToHtml` or `messageToText` (`StringTools.ts`).
- `src/client/main/gui/ProjectExplorerOld.ts` is dead code: nothing imports it.
- Much code was ported from the Java Online-IDE, so some names are leftovers (e.g. `Formatter` registers for language `myJava`, `spritesheetId` on `Workspace`).
- Code comments and UI text mix German and English. Commit messages are in English.

## Test
- Use playwright to execute GUI Tests: start dev server on port 4000, then URL http://localhost:4000/embedded.html for embedded version and http://localhost:4000/index.html for full GUI version. For full GUI version use username and password given in file @intern\keys\dev-credentials.md. 

### Dev server lifecycle (Windows)
`npm run dev` starts a chain of processes (bash → npm → cmd → vite). Stopping the background task, or the session ending, kills only the outer shell. `vite` survives and keeps port 4000 blocked.
- Before starting, check `Get-NetTCPConnection -LocalPort 4000 -State Listen` (PowerShell). If something is listening, reuse it: Vite reloads changed files, so never start a second server. Don't use `netstat | grep LISTENING`: this Windows prints the state in German (`ABHÖREN`).
- Stop it by port, not by stopping the task. The rest of the process chain then exits by itself:
  `Get-NetTCPConnection -LocalPort 4000 -State Listen | % { taskkill /PID $_.OwningProcess /T /F }`
- Stop the server at the end of a task unless the user asks to keep it running.
- `server.strictPort` is set in `vite.config.ts`, so a blocked port makes `npm run dev` fail instead of silently moving to 4001.