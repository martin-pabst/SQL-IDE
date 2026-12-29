import * as monaco from 'monaco-editor';
import { TokenType } from "../../compiler/lexer/Token.js";
import { Parser, SQLStatement } from "../../compiler/parser/Parser.js";
import { Table } from "../../compiler/parser/SQLTable.js";
import { SQLType } from "../../compiler/parser/SQLTypes.js";
import { quoteIdentifier } from "../../compiler/parser/SQLQuoting.js";
import { translateQuery } from "../../compiler/parser/StatementTranslator.js";
import { StatementCleaner } from "../../compiler/parser/StatementCleaner.js";
import { AlterTableTranslator, translateAlterTableError } from "../../compiler/parser/AlterTableTranslator.js";
import { QueryResult } from "../../sqljs-worker/DatabaseTools.js";
import { messageToText } from "../../../tools/StringTools.js";
import { DOM } from "../../../tools/DOM.js";
import { downloadFile } from "../../../tools/HtmlTools.js";
import { WDatabase } from "../../workspace/WDatabase.js";
import { Workspace } from "../../workspace/Workspace.js";
import { Main } from "../Main.js";
import { MainBase } from "../MainBase.js";
import jQuery from "jquery";
import { Tab, TabManager } from '../../../tools/TabManager.js';
import '/assets/css/datatable.css'
import '/assets/css/resulttab.css'
import { getNullText } from './TableViewSettings.js';
import { valueToText } from './TableEditorValues.js';
import { CsvExporter } from './CsvExporter.js';
import { Lexer } from '../../compiler/lexer/Lexer.js';
import { Module } from '../../compiler/parser/Module.js';
import { GUIFile } from '../../compiler/parser/GUIFile.js';
import { SymbolResolver } from '../../compiler/parser/SymbolResolver.js';
import { TableEditorMessages } from './language/TableEditorMessages.js';
import { GuiMessages } from "./language/GuiMessages.js";
import { DatabaseMessages } from "./language/DatabaseMessages.js";

type RuntimeError = {
    statement: SQLStatement,
    message: string,
    isCompileError?: boolean    // the statement wasn't executed, its error is already marked by ErrorManager
}

export interface WriteQueryListener {
    notify(statements: SQLStatement[]): void;
}

export class ResultsetPresenter {

    $paginationDiv: JQuery<HTMLDivElement>;
    $infoDiv: JQuery<HTMLDivElement>;
    $arrowLeft: JQuery<HTMLDivElement>;
    $arrowRight: JQuery<HTMLDivElement>;

    paginationFrom: number;
    paginationAll: number;

    paginationSize: number = 1000;

    result: QueryResult;
    resultColumnTypes: SQLType[];

    writeQueryListeners: WriteQueryListener[] = [];

    /** Errors of the last execution and the state of the editor at this time */
    private runtimeErrors: { errors: RuntimeError[], model: monaco.editor.ITextModel, version: number } = null;

    $resultHeader: JQuery<HTMLDivElement>;
    $resultBody: JQuery<HTMLDivElement>;


    tab: Tab;

    public static StatementDelimiter: string = ";\n\n"

    constructor(private main: MainBase, private tabManager: TabManager) {

        this.tab = new Tab('Results', GuiMessages.Results(), ["jo_scrollable", "jo_editorFontSize", "jo_resultTab"])
        tabManager.addTab(this.tab);
        let $resultDiv = jQuery(this.tab.bodyDiv);

        let $resultInner = jQuery('<div class="jo_result-inner"></div>');
        this.$resultHeader = jQuery('<div class="jo_result-header"></div>');
        this.$resultBody = jQuery('<div class="jo_result-body jo_scrollable"></div>');

        $resultDiv.append($resultInner);
        $resultInner.append(this.$resultHeader, this.$resultBody);

        this.$paginationDiv = jQuery('<div class="jo_pagination"></div>');

        tabManager.tabheadingRightDiv.append(this.$paginationDiv[0]);

        const $exportCsvButton = jQuery('<div class="jo_button jo_active img_export-csv"></div>')
        this.$arrowLeft = jQuery('<div class="jo_button img_arrow-left jo_active"></div>');
        this.$infoDiv = jQuery('<div class="jo_pagination_info"><span class="jo_pagination_fromto"></span>/<span class="jo_pagination_all"></span></div>');
        this.$arrowRight = jQuery('<div class="jo_button img_arrow-right jo_active"></div>');

        this.$paginationDiv.empty();
        this.$paginationDiv.append($exportCsvButton, this.$arrowLeft, this.$infoDiv, this.$arrowRight);

        this.$paginationDiv.hide();

        this.tab.onShow = () => {
            this.$paginationDiv.show();
        };

        this.tab.onHide = () => {
            this.$paginationDiv.hide();
        };

        let mousePointer = (window.PointerEvent ? "pointer" : "mouse") + 'up';

        let that = this;
        this.$arrowLeft.on(mousePointer, (e) => {
            if (that.paginationFrom > 1) {
                that.paginationFrom = Math.max(that.paginationFrom - that.paginationSize, 1);
                if (that.paginationFrom % 1000 != 1) {
                    that.paginationFrom = (Math.floor(that.paginationFrom / that.paginationSize) + 1) * that.paginationSize + 1;
                }
                that.showResults();
                that.activateButtons();
            }
        })

        this.$arrowRight.on(mousePointer, (e) => {
            if (that.paginationFrom < this.paginationAll - that.paginationSize + 1) {
                that.paginationFrom = Math.min(that.paginationFrom + that.paginationSize, that.paginationAll - that.paginationSize + 1);
                that.showResults();
                that.activateButtons();
            }
        })

        $exportCsvButton.on('click', () => {
            this.exportCSV();
        })

    }

    public addWriteQueryListener(listener: WriteQueryListener) {
        this.writeQueryListeners.push(listener);
    }

    private activateButtons() {
        this.$arrowLeft.toggleClass('jo_active', this.paginationFrom > 1);
        this.$arrowRight.toggleClass('jo_active', this.paginationFrom < this.paginationAll - this.paginationSize + 1);
    }

    exportCSV() {
        // console.log("Using semicolon as separator and no quotation marks for CSV export, because school has id 243.");
        CsvExporter.export(this.main, this.result, "results.csv");
    }

    executeSelectedStatements() {

        this.executeStatements(this.fetchSelectedStatements() ?? []);

    }

    excecuteStatementsFromString(statement: string) {
        let module: Module = new Module(new GUIFile(this.main, "temp.intern", statement), this.main);
        let lexed = new Lexer().lex(statement);
        module.errors[0] = lexed.errors;
        module.tokenList = lexed.tokens;
        new Parser().parse(module);
        let databaseTool = this.main.getDatabaseTool();
        let symbolResolver: SymbolResolver = new SymbolResolver(databaseTool, this.main.getSettings());
        symbolResolver.start(module);

        for(let st of module.sqlStatements){
            st.sql = statement.substring(this.getOffset(statement, st.from.line, st.from.column), this.getOffset(statement, st.to.line, st.to.column));
        }

        this.executeStatements(module.sqlStatements);
    }

    getOffset(statement: string, line: number, column: number): number {
        let lines = statement.split("\n");
        let offset = 0;
        for (let i = 0; i < line - 1; i++) {
            offset += lines[i].length + 1;
        }
        offset += column - 1;
        return offset;
    }

    /**
     * Statements with errors would possibly do something else than the user wants, so they aren't executed. The exception are
     * errors which may be caused by the structure of the database (e.g. an unknown column) if a preceding statement changes it.
     */
    private isExecutable(statement: SQLStatement, precedingStatements: SQLStatement[]): boolean {
        if (!statement.hasErrors) return true;
        return !statement.hasSyntaxErrors && precedingStatements.some(st => !st.hasErrors && this.isDDLStatement(st));
    }

    executeStatements(allStatements: SQLStatement[]) {

        let rollback = allStatements.find(st => st.ast.type == TokenType.omittedeStatement && st.ast.isRollback);
        if (rollback != null) {
            this.showErrors([{ statement: rollback, message: messageToText(rollback.firstError), isCompileError: true }]);
            return;
        }

        let statements = allStatements.filter((st, i) => this.isExecutable(st, allStatements.slice(0, i)));
        let errors: RuntimeError[] = allStatements.filter(st => !statements.includes(st))
            .map(st => ({ statement: st, message: GuiMessages.StatementNotExecuted() + " " + messageToText(st.firstError), isCompileError: true }));
        statements = statements.filter(st => st.ast.type != TokenType.omittedeStatement);

        if (statements.length == 0) {
            if (errors.length > 0) this.showErrors(errors);
            return;
        }

        let hasDDLStatements: boolean = statements.some(st => this.isDDLStatement(st));
        let hasWriteStatements: boolean = statements.some(st => this.isWriteStatement(st));
        let workspace = this.main.getCurrentWorkspace();
        let database = workspace.database;

        if (hasDDLStatements && workspace.permissions <= 1) {
            alert(DatabaseMessages.noPermissionToChangeStructure());
            return;
        }

        if (hasWriteStatements && workspace.permissions == 0) {
            alert(DatabaseMessages.noPermissionToWrite());
            return;
        }

        if (hasDDLStatements || hasWriteStatements) {
            if (this.main.isEmbedded()) {
                this.executeDDLWriteStatementsEmbedded(workspace, statements, database, undefined, errors);

            } else {
                this.executeDDLWriteStatementsInOnlineIDE(workspace, statements, database, undefined, errors);
            }

        } else {
            this.executeStatementsIntern(statements, 0, [], () => { }, errors);
        }

    }

    /**
     * Executes a single insert, update or delete statement which was generated by the IDE (see TableEditor). It is
     * treated like a statement written by the user (permissions, synchronization with the server, write history), but:
     * - It is passed to SQLite as it is. (The lexer would interpret backslashes inside of string constants.)
     * - Errors are not shown in the errors tab but passed to onFinished.
     *
     * Don't execute the next statement before onFinished is called: only then the database version is up to date.
     */
    executeGeneratedStatement(type: TokenType, sql: string, onFinished: (error?: string) => void) {
        let position = { line: 1, column: 1, length: 0 };
        let statement: SQLStatement = {
            ast: <any>{ type: type, position: position, endPosition: position, symbolTable: null },
            from: position,
            to: position,
            hasErrors: false,
            hasSyntaxErrors: false,
            hasWarnings: false,
            sql: sql,
            isGenerated: true,
            resultTypes: []
        }

        let workspace = this.main.getCurrentWorkspace();

        if (workspace.permissions == 0) {
            onFinished(TableEditorMessages.ReadOnly());
            return;
        }

        if (this.main.isEmbedded()) {
            this.executeDDLWriteStatementsEmbedded(workspace, [statement], workspace.database, onFinished);
        } else {
            this.executeDDLWriteStatementsInOnlineIDE(workspace, [statement], workspace.database, onFinished);
        }
    }

    executeDDLWriteStatementsEmbedded(workspace: Workspace, statements: SQLStatement[], database: WDatabase,
        onFinished?: (error?: string) => void, errors: RuntimeError[] = []) {
        let sucessfullyExecutedModifyingStatements: SQLStatement[] = [];
        this.executeStatementsIntern(statements, 0, sucessfullyExecutedModifyingStatements, () => {

            if (sucessfullyExecutedModifyingStatements.length == 0) {
                onFinished?.(errors[0]?.message);
                return;
            }

            this.writeQueryListeners.forEach(listener => listener.notify(sucessfullyExecutedModifyingStatements))
            onFinished?.();

            this.main.getDatabaseExplorer().refresh();
        }, errors)
    }

    private executeDDLWriteStatementsInOnlineIDE(workspace: Workspace, statements: SQLStatement[], database: WDatabase,
        onFinished?: (error?: string) => void, errors: RuntimeError[] = []) {
        let main: Main = <Main>this.main;
        let worker = main.getDatabaseTool().worker;
        // Step 1: Update Database to newest version to avoid potential database reset
        main.networkManager.getNewStatements(workspace, (new_statements, firstStatementIndex) => {

            main.notifier.executeNewStatements(new_statements, firstStatementIndex, () => { },
                () => {
                    // Statements of the TableEditor may be triggered by a click on another workspace (the input field
                    // loses focus). Don't execute them in the database of the new workspace.
                    if (onFinished && main.getDatabaseTool().worker != worker) {
                        onFinished(TableEditorMessages.DatabaseReplaced());
                        return;
                    }

                    // Step 2: Execute new statements to see which are successful
                    let sucessfullyExecutedModifyingStatements: SQLStatement[] = [];
                    this.executeStatementsIntern(statements, 0, sucessfullyExecutedModifyingStatements, () => {

                        if (sucessfullyExecutedModifyingStatements.length == 0) {
                            onFinished?.(errors[0]?.message);
                            return;
                        }

                        let modifyingStatements = sucessfullyExecutedModifyingStatements.map(st => st.sqlCleaned == null ? st.sql : st.sqlCleaned)
                        database.statements = database.statements.concat(modifyingStatements);
                        this.main.getHistoryViewer().appendStatements(modifyingStatements);
                        let versionBefore = database.version;
                        // Increase version before the server answers, so that its push message about these statements is ignored
                        database.version += modifyingStatements.length;

                        // Step 3: Send successful statements to server in order to retrieve new db-version-number
                        main.networkManager.AddDatabaseStatements(workspace, versionBefore, modifyingStatements, (statements_before, new_version) => {

                            // Step 5 (worst case): statements before is not empty, so they should be executed before the statements executed in step 2
                            // => clear whole database and execute all statements in the right order, beginning with an empty database.
                            if (statements_before.length > 0) {

                                workspace.database.version = 0;
                                workspace.database.statements = [];
                                main.networkManager.getNewStatements(workspace, (allStatements, firstNewStatementIndex) => {
                                    database.statements = allStatements;
                                    database.version = firstNewStatementIndex + allStatements.length - 1;
                                    this.resetDatabase(database, (replayErrors) => {
                                        // Our statements were successful in step 2 but may fail after those of the other users.
                                        if (!onFinished) {
                                            let lostStatements = this.getErrorsOfStatements(sucessfullyExecutedModifyingStatements, replayErrors);
                                            if (lostStatements.length > 0) this.showErrors(errors.concat(lostStatements));
                                        }
                                        onFinished?.();
                                    });
                                }, onFinished)


                            } else {

                                onFinished?.();
                                main.getDatabaseExplorer().refresh();

                            }

                        }, (error) => {
                            if (!onFinished) return;

                            // The server didn't store the statements, so remove them from the local database, too.
                            database.statements = database.statements.slice(0, database.statements.length - modifyingStatements.length);
                            database.version -= modifyingStatements.length;
                            if (main.getDatabaseTool().worker == worker) {
                                this.resetDatabase(database, () => onFinished(error));
                            } else {
                                onFinished(error);
                            }
                        });
                    }, errors);
                }, false);
        }, onFinished);
    }

    /**
     * @param replayErrors errors reported by DatabaseTool.initializeWorker
     */
    private getErrorsOfStatements(statements: SQLStatement[], replayErrors: string[]): RuntimeError[] {
        const praefix = "Error while setting up database: ";
        let errors: RuntimeError[] = [];
        for (let statement of statements) {
            let suffix = ", query: " + (statement.sqlCleaned ?? statement.sql);
            let error = replayErrors.find(e => e.endsWith(suffix));
            if (error == null) continue;
            errors.push({ statement: statement, message: translateAlterTableError(error.substring(praefix.length, error.length - suffix.length)) });
        }
        return errors;
    }

    /**
     * Rebuilds the database and the write history from database.statements.
     */
    resetDatabase(database: WDatabase, callback?: (errors: string[]) => void) {
        this.main.getHistoryViewer().clearAndShowStatements(database.statements);
        this.main.getDatabaseTool().initializeWorker(database.templateDump, database.statements, (errors) => {
            callback?.(errors);
            this.main.getDatabaseExplorer().refresh();
        })
    }

    executeStatementsString(statements: string[], fromIndex: number, callback: () => void) {
        if (statements.length == 0) {
            callback();
            return;
        }

        if (fromIndex < statements.length) {
            this.main.getDatabaseTool().executeQuery(statements[fromIndex],
                (results) => { this.executeStatementsString(statements, fromIndex + 1, callback) },
                (error) => { console.log("Error when executing statement " + statements[fromIndex] + "\nError : " + error); this.executeStatementsString(statements, fromIndex + 1, callback) });
        } else {
            callback();
        }
    }


    private executeStatementsIntern(statements: SQLStatement[], index: number, successfullyExecutedModifyingStatements: SQLStatement[], callback: () => void, errors: RuntimeError[] = []) {

        if (index >= statements.length) {
            if (!statements.some(st => st.isGenerated)) this.showErrors(errors);

            callback();
            return;
        }

        let statement = statements[index];


        let callback1 = () => {
            this.executeStatementsIntern(statements, index + 1, successfullyExecutedModifyingStatements, callback, errors);
        }

        if (statement.ast == null) {
            callback1();
            return;
        }

        if (statement.ast.type == TokenType.keywordSelect) {
            let laterSelectExists: boolean = false;
            for (let j = index + 1; j < statements.length; j++) laterSelectExists = laterSelectExists || this.isSelectStatement(statements[j]);
            if (laterSelectExists) {
                callback1();
            } else {
                let lastSelect = statement.ast;
                while (lastSelect.union != null) lastSelect = lastSelect.union;

                let sql = translateQuery(statement);
                // limit isn't allowed after values (1, 2), (3, 4)
                if (lastSelect.limitNode == null && lastSelect.values == null) sql += " limit 100000";
                this.main.getDatabaseTool().executeQuery(sql,
                    (results) => { this.presentResultsIntern(statement.sql, results, statement.resultTypes); callback1(); },
                    (error) => { errors.push({ statement: statement, message: error }); callback1(); });
            }
        } else if (statement.ast.type == TokenType.keywordAlter) {
            new AlterTableTranslator(this.main.getDatabaseTool()).translate(statement.ast, statement.sql).then(sql => {
                statement.sqlCleaned = sql;
                console.log(sql);
                this.main.getDatabaseTool().executeQuery(sql, (results) => { successfullyExecutedModifyingStatements.push(statement); callback1(); },
                    (error) => { errors.push({ statement: statement, message: translateAlterTableError(error) }); callback1(); });
            }, (error: Error) => { errors.push({ statement: statement, message: error.message }); callback1(); });
        } else {
            let sql: string;
            try {
                sql = statement.isGenerated ? statement.sql : new StatementCleaner().clean(statement);
            } catch (error) {
                // Statements with syntax errors may be incomplete. The other statements have to be executed nevertheless.
                errors.push({ statement: statement, message: error.message });
                callback1();
                return;
            }
            console.log(sql);
            this.main.getDatabaseTool().executeQuery(sql, (results) => { successfullyExecutedModifyingStatements.push(statement); callback1(); }, (error) => { errors.push({ statement: statement, message: error }); callback1(); });
        }

    }

    oldErrorDecorations: string[] = [];
    showErrorDecorations(errors: RuntimeError[]) {

        let minimapColors = {
            "error": "#bc1616",
            "warning": "#cca700",
            "info": "#75beff"
        }

        let editor: monaco.editor.IStandaloneCodeEditor = this.main.getMonacoEditor();

        let markers: monaco.editor.IMarkerData[] = [];
        let decorations: monaco.editor.IModelDeltaDecoration[] = [];
        for (let error of errors) {
            if (error.isCompileError) continue;
            let errorlevel = "error";

            let linesDecorationsClassName: string;
            let borderLeftClass: string;
            let minimapColor: string = minimapColors[errorlevel];

            switch (errorlevel) {
                case "error": linesDecorationsClassName = 'jo_revealErrorLine'; borderLeftClass = "jo_borderLeftError"; break;
                case "warning": linesDecorationsClassName = 'jo_revealWarningLine'; borderLeftClass = "jo_borderLeftWarning"; break;
                case "info": linesDecorationsClassName = 'jo_revealInfoLine'; borderLeftClass = "jo_borderLeftInfo"; break;
            }

            let severity: monaco.MarkerSeverity;
            switch (errorlevel) {
                case "error": severity = monaco.MarkerSeverity.Error; break;
                case "warning": severity = monaco.MarkerSeverity.Warning; break;
                case "info": severity = monaco.MarkerSeverity.Info; break;
            }

            markers.push({
                startLineNumber: error.statement.from.line,
                startColumn: error.statement.from.column,
                endLineNumber: error.statement.to.line,
                endColumn: error.statement.to.column,
                message: error.message,
                severity: severity
            });

            decorations.push({
                range: {
                    startLineNumber: error.statement.from.line,
                    startColumn: error.statement.from.column,
                    endLineNumber: error.statement.to.line,
                    endColumn: error.statement.to.column,
                },
                options: {
                    linesDecorationsClassName: linesDecorationsClassName,
                    minimap: {
                        position: monaco.editor.MinimapPosition.Inline,
                        color: minimapColor
                    }
                }

            });


        }

        let model = this.main.getCurrentlyEditedModule()?.file.getMonacoModel();
        if (model) {
            monaco.editor.setModelMarkers(model, 'runtime', markers);
            this.oldErrorDecorations = model.deltaDecorations(this.oldErrorDecorations, decorations);
        }

    }

    showTable(table: Table) {
        let statement = "select * from " + quoteIdentifier(table.identifier) + ";";
        this.main.getDatabaseTool().executeQuery(statement,
            (results) => {
                this.presentResultsIntern(statement, results, table.columns.map(c => c.type));
            },
            (error) => { });
    }



    /**
     * If a statement changes the structure of the database then all files are compiled again, and ErrorManager replaces the
     * content of the errors tab. Errors of the last execution must stay visible until the user changes the text.
     */
    showRuntimeErrorsAgain() {
        let model = this.main.getMonacoEditor().getModel();
        if (this.runtimeErrors == null || this.runtimeErrors.errors.length == 0 || model == null
            || this.runtimeErrors.model != model || this.runtimeErrors.version != model.getVersionId()) return;
        this.showErrors(this.runtimeErrors.errors, false);
    }

    showErrors(errors: RuntimeError[], activateTab: boolean = true) {

        let model = this.main.getMonacoEditor().getModel();
        this.runtimeErrors = { errors: errors, model: model, version: model?.getVersionId() };

        let errorsTab = this.tabManager.getTabByName('Errors');

        let $runtimeErrorsTab = jQuery(errorsTab.bodyDiv);
        let $runtimeErrorsTabHeading = $runtimeErrorsTab.find('.jo_errorsTabheading');

        if (errors.length == 0) {
            // Warnings of the compiler stay visible after the execution
            this.main.getBottomDiv().errorManager?.showErrors(this.main.getCurrentWorkspace());
            return;
        }

        $runtimeErrorsTab.empty();
        this.showErrorDecorations(errors);

        let mousePointer = window.PointerEvent ? "pointer" : "mouse";
        if (activateTab) $runtimeErrorsTabHeading.trigger(mousePointer + "down");

        let $errorList = jQuery('<div class="jo_errorlist"></div>');
        $runtimeErrorsTab.append($errorList);

        for (let error of errors) {
            let query = error.statement.sql;
            query = query.replace(/\n/g, " ");
            query = query.replace(/\s\s+/g, ' ');

            let $errorLine = jQuery('<div class="jo_error-line" style="flex-direction:column; width: fit-content"></div>')
            $errorList.append($errorLine);

            $errorLine.on(mousePointer + 'down', () => {
                let range = {
                    startColumn: error.statement.from.column, startLineNumber: error.statement.from.line,
                    endColumn: error.statement.to.column, endLineNumber: error.statement.to.line
                };

                this.main.getMonacoEditor().revealRangeInCenter(range);
                $errorList.find('.jo_error-line').removeClass('jo_active');
                $errorLine.addClass('jo_active');

            })


            let $sqlDiv = jQuery('<div class="jo_sqlErrorStatement"></div>');
            $errorLine.append($sqlDiv);

            monaco.editor.colorize(query, "vscSQL", {}).then(
                (html) => { $sqlDiv.html(html) });

            let $messageDiv = jQuery('<div class="jo_sqlErrorMessage"></div>').text(error.message);    // may contain values of the database
            $errorLine.append($messageDiv);

        }

        errorsTab.show();

    }

    isSelectStatement(statement: SQLStatement): boolean {
        return statement.ast != null && statement.ast.type == TokenType.keywordSelect;
    }

    isDDLStatement(statement: SQLStatement): boolean {
        return statement.ast != null && [TokenType.keywordCreate, TokenType.keywordDrop, TokenType.keywordAlter, TokenType.keywordView, TokenType.keywordIndex, TokenType.dropIndex].indexOf(statement.ast.type) >= 0;
    }

    isWriteStatement(statement: SQLStatement): boolean {
        return statement.ast != null && [TokenType.keywordInsert, TokenType.keywordDelete, TokenType.keywordUpdate, TokenType.keywordDrop].indexOf(statement.ast.type) >= 0;
    }

    private presentResultsIntern(query: string, results: QueryResult[], columnTypes: SQLType[]) {

        this.tab.show();

        this.result = results.pop();
        this.resultColumnTypes = columnTypes;


        query = query.replace(/\n/g, " ");
        query = query.replace(/\s\s+/g, ' ');
        query = query.replace(/limit 100000/g, '');

        monaco.editor.colorize(query, "vscSQL", {}).then(
            (html) => { this.$resultHeader.html(html) });

        this.paginationAll = this.result ? this.result.values.length : 0;
        this.$infoDiv.find('.jo_pagination_all').html(`${this.paginationAll}`);
        this.paginationFrom = 1;
        this.$paginationDiv.show();
        this.activateButtons();

        this.showResults();

    }

    public clear() {

        this.$resultBody.empty();
        this.$paginationDiv.hide();
    }

    private showResultsBusy: boolean = false;
    private showResultPending: boolean = false;

    private showResults() {

        if (this.result == null) {
            this.$infoDiv.find('.jo_pagination_fromto').html('---');
            this.$resultBody.html(DatabaseMessages.emptyResult());
            return;
        }

        let that = this;
        let from = this.paginationAll == 0 ? 0 : this.paginationFrom;
        let to = this.paginationAll == 0 ? 0 : Math.min(this.paginationFrom + this.paginationSize - 1, this.paginationAll);
        this.$infoDiv.find('.jo_pagination_fromto').html(`${from}-${to}`)

        if (this.showResultsBusy) {
            if (this.showResultPending) {
                return;
            }
            this.showResultPending = true;
            let waitFunction = () => {
                if (that.showResultsBusy) {
                    setTimeout(() => {
                        waitFunction();
                    }, 200);
                } else {
                    that.showResultPending = false;
                    that.showResults();
                }
            }
            setTimeout(waitFunction, 200);
            return;
        }

        this.showResultsBusy = true;

        let types = this.resultColumnTypes;
        let nullText = getNullText(this.main);

        let table = DOM.makeElement(undefined, 'table', 'jo_dataTable');
        let headingRow = DOM.makeElement(DOM.makeElement(table, 'thead'), 'tr', 'jo_dataTable-headings');
        this.result.columns.forEach((column, index) => {
            let th = DOM.makeElement(headingRow, 'th');
            th.textContent = column;
            th.title = types[index]?.toString() ?? "";
        });
        let tbody = DOM.makeElement(table, 'tbody');

        let rows = this.result.values.slice(this.paginationFrom - 1, this.paginationFrom + this.paginationSize - 1);

        let i = 0;

        let f = () => {
            if (i < rows.length) {
                for (let j = i; j < Math.min(i + 200, rows.length); j++) {
                    let tr = DOM.makeElement(tbody, 'tr');
                    rows[j].forEach((value, index) => {
                        let td = DOM.makeElement(tr, 'td');
                        td.textContent = value == null ? nullText : valueToText(value, types[index]);
                        td.classList.toggle('jo_dataTable-null', value == null);
                    });
                }
                i = Math.min(i + 200, rows.length);
                if (i < rows.length) {
                    setTimeout(f, 30);
                } else {
                    this.$resultBody.empty().append(table);
                    this.showResultsBusy = false;
                }
            }
        }

        f();

    }


    fetchSelectedStatements(): SQLStatement[] {
        let module = this.main.getCurrentlyEditedModule();
        if (module == null) return null;

        let monacoEditor = this.main.getMonacoEditor();
        // console.log(monacoEditor.getSelection());
        // console.log(monacoEditor.getPosition());

        let statements: SQLStatement[] = module.getSQLSTatementsAtSelection(monacoEditor.getSelection());
        for (let statement of statements) {
            statement.sql = monacoEditor.getModel().getValueInRange({
                startColumn: statement.from.column,
                startLineNumber: statement.from.line, endColumn: statement.to.column, endLineNumber: statement.to.line
            });
        }

        // let sqlStatement = module.getSQLStatementAtPosition(monacoEditor.getPosition());

        return statements;

    }



}