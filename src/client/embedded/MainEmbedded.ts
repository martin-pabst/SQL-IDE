import * as monaco from 'monaco-editor';
import { Compiler, CompilerStatus } from "../compiler/Compiler.js";
import { Module } from "../compiler/parser/Module.js";
import { SemicolonAngel } from "../compiler/parser/SemicolonAngel.js";
import { ActionManager } from "../main/gui/ActionManager.js";
import { BottomDiv } from "../main/gui/BottomDiv.js";
import { DatabaseExplorer } from "../main/gui/DatabaseExplorer.js";
import type { SerializedDatabaseDiagram } from "../main/gui/diagrams/DatabaseDiagram.js";
import { Editor } from "../main/gui/Editor.js";
import { HistoryViewer } from "../main/gui/HistoryViewer.js";
import { ProgramControlButtons } from "../main/gui/ProgramControlButtons.js";
import { ResultsetPresenter } from "../main/gui/ResultsetPresenter.js";
import { RightDiv } from "../main/gui/RightDiv.js";
import { ThemeManager, type ThemeName } from "../main/gui/ThemeManager.js";
import { WaitOverlay } from "../main/gui/WaitOverlay.js";
import { MainBase } from "../main/MainBase.js";
import { DatabaseImportExport } from "../../tools/DatabaseImportExport.js";
import { DatabaseFetcher } from "../../tools/DatabaseLoader.js";
import { DatabaseTool } from "../sqljs-worker/DatabaseTools.js";
import { openContextMenu } from "../../tools/HtmlTools.js";
import { Workspace } from "../workspace/Workspace.js";
import { EmbeddedIndexedDB } from "./EmbeddedIndexedDB.js";
import { OnlineIDEAccessImpl } from "./EmbeddedInterface.js";
import { EmbeddedSlider } from "./EmbeddedSlider.js";
import { JOScript } from "./EmbeddedStarter.js";
import { WriteQueryManager } from "./WriteQueryManager.js";

import gridUrl from '/assets/graphics/grid.svg';

import jQuery from "jquery";
import { GUIFile } from '../compiler/parser/GUIFile.js';
import { EmbeddedFileExplorer } from './EmbeddedFileExplorer.js';
import { Settings } from '../settings/Settings.js';
import type { SettingValues } from '../settings/SettingsMetadata.js';
import { SecureJSON } from '../../tools/SecureJSON.js';
import { isLanguageId, languages, setLanguageId } from '../../tools/language/LanguageManager.js';
import { DatabaseMessages } from '../main/gui/language/DatabaseMessages.js';
import { EmbeddedMessages } from './EmbeddedMessages.js';

type JavaOnlineConfig = {
    withFileList?: boolean,
    withOutput?: boolean,
    withErrorList?: boolean,
    withBottomPanel?: boolean,
    /** Tab "DB (Graph)", default: true */
    withDatabaseDiagram?: boolean,
    id?: string,
    databaseURL?: string,
    enableFileAccess?: boolean,
    settings?: SettingValues,

    /**
     * 'auto' follows the dark mode setting of the operating system/browser when the IDE starts.
     * Default: 'dark'.
     * As all Monaco editors on a page share one theme, the first embedded IDE on the page
     * determines the theme of all code editors.
     */
    theme?: ThemeName | "auto",

    /**
     * Language of the user interface: 'de', 'en' or 'fr'. Default: 'de'.
     * All embedded IDEs on a page share one language, so it's sufficient to set it for the first one.
     */
    language?: string
}

export class MainEmbedded implements MainBase {
    isEmbedded(): boolean { return true; }

    getCompiler(): Compiler {
        return this.compiler;
    }
    getCurrentWorkspace(): Workspace {
        return this.currentWorkspace;
    }
    getMonacoEditor(): monaco.editor.IStandaloneCodeEditor {
        return this.editor.editor;
    }

    getRightDiv(): RightDiv {
        return this.rightDiv;
    }

    getBottomDiv(): BottomDiv {
        return this.bottomDiv;
    }

    getActionManager(): ActionManager {
        return this.actionManager;
    }

    getCurrentlyEditedFile(): GUIFile {
        if (this.config.withFileList && this.lastActiveFile != null) {
            return this.lastActiveFile;
        } else {
            return this.currentWorkspace.moduleStore.getFirstModule().file;
        }
    }

    getCurrentlyEditedModule(): Module {
        return this.currentWorkspace.getCurrentlyEditedModule();
    }

    getDatabaseTool(): DatabaseTool {
        return this.databaseTool;
    }

    getDatabaseExplorer(): DatabaseExplorer {
        return this.databaseExplorer;
    }

    loadDatabaseDiagram(workspace: Workspace): SerializedDatabaseDiagram | undefined {
        return this.databaseDiagramData;
    }

    saveDatabaseDiagram(workspace: Workspace, diagram: SerializedDatabaseDiagram): void {
        this.databaseDiagramData = diagram;
        if (this.config.id != null) this.indexedDB?.writeScript(this.getDatabaseDiagramKey(), JSON.stringify(diagram));
    }

    private readDatabaseDiagram() {
        this.indexedDB.getScript(this.getDatabaseDiagramKey(), (json) => {
            if (json == null) return;
            this.databaseDiagramData = JSON.parse(json);
            this.rightDiv.databaseDiagram?.onStoredLayoutLoaded();
        });
    }

    private getDatabaseDiagramKey(): string {
        return this.config.id + "-databaseDiagram";
    }

    getResultsetPresenter(): ResultsetPresenter {
        return this.bottomDiv.resultsetPresenter;
    }

    getWaitOverlay(): WaitOverlay {
        return this.waitOverlay;
    }

    getHistoryViewer(): HistoryViewer {
        return this.bottomDiv.historyViewer;
    }

    config: JavaOnlineConfig;

    editor: Editor;
    programPointerDecoration: string[] = [];
    programPointerModule: Module;

    currentWorkspace: Workspace;
    actionManager: ActionManager;

    compiler: Compiler;

    $debuggerDiv: JQuery<HTMLElement>;

    bottomDiv: BottomDiv;
    $filesListDiv: JQuery<HTMLElement>;

    $hintDiv: JQuery<HTMLElement>;
    $monacoDiv: JQuery<HTMLElement>;
    $codeResetButton: JQuery<HTMLElement>;
    $databaseResetButton: JQuery<HTMLElement>;

    programIsExecutable = false;
    version: number = 0;

    timerHandle: any;

    rightDiv: RightDiv;
    $rightDivInner: JQuery<HTMLElement>;

    fileExplorer: EmbeddedFileExplorer;

    debounceDiagramDrawing: any;

    indexedDB: EmbeddedIndexedDB;

    compileRunsAfterCodeReset: number = 0;

    semicolonAngel: SemicolonAngel;

    databaseTool: DatabaseTool;

    databaseExplorer: DatabaseExplorer;

    waitOverlay: WaitOverlay;

    writeQueryManager: WriteQueryManager;

    databaseDiagramData: SerializedDatabaseDiagram | undefined;

    initialTemplateDump: Uint8Array;
    initialStatements: string[] = [];   // stays empty if there's no databaseURL

    lastActiveFile?: GUIFile;

    settings: Settings;

    themeManager: ThemeManager;


    constructor($div: JQuery<HTMLElement>, private scriptList: JOScript[]) {

        this.readConfig($div);
        this.initLanguage();

        this.themeManager = new ThemeManager($div[0]);
        this.themeManager.switchTheme(this.getThemeNameFromConfig());

        this.writeQueryManager = new WriteQueryManager(this, (this.config.databaseURL == null ? "Empty database" : this.config.databaseURL) + this.config.id);

        this.initGUI($div);

        this.currentWorkspace = new Workspace("Embedded-Workspace", this, 0);
        this.initScripts();

        this.databaseExplorer = new DatabaseExplorer(this, this.rightDiv.$dbTreeDiv);
        this.databaseTool = new DatabaseTool(this);
        if (this.config.databaseURL != null) {
            new DatabaseFetcher(this).load(this.config.databaseURL, this.getWaitOverlay()).then((loadableDb) => {
                this.initialTemplateDump = loadableDb.binDump;
                this.initialStatements = loadableDb.statements == null ? [] : loadableDb.statements;
                this.initDatabase();
            }).catch((error: string) => {
                alert(DatabaseMessages.errorLoading(error))
            })
        } else {
            this.initDatabase();
        }

        this.semicolonAngel = new SemicolonAngel(this);

        if (this.config.enableFileAccess) {
            //@ts-ignore
            window.sql_ide_access = new OnlineIDEAccessImpl();
            OnlineIDEAccessImpl.registerIDE(this);
        }


    }

    private initLanguage() {
        let language = this.config.language;
        if (language == null) return;

        if (isLanguageId(language)) {
            setLanguageId(language);
        } else {
            console.warn(`SQL-IDE: Invalid value '${language}' for configuration parameter language. Valid values are ${languages.map(l => "'" + l.id + "'").join(", ")}.`);
        }
    }

    getThemeNameFromConfig(): ThemeName {
        let theme = this.config.theme;
        if (theme == null) return "dark";

        if (theme == "auto") {
            return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
        }

        if (ThemeManager.isThemeName(theme)) return theme;

        console.warn(`SQL-IDE: Invalid value '${theme}' for configuration parameter theme. Valid values are 'dark', 'light' and 'auto'. Using theme 'dark'.`);
        return "dark";
    }

    initDatabase() {
        this.resetDatabase(() => {

            this.indexedDB = new EmbeddedIndexedDB("SQL-IDE");
            this.indexedDB.open(() => {

                if (this.config.id != null) {
                    this.writeQueryManager.indexedDBReady(this.indexedDB);
                    this.readScripts(() => { });
                    this.readDatabaseDiagram();
                }

            });

        });
    }

        getSettings(): Settings {
        let userSettings = this.config.settings || {};

        if (!this.settings) {
            this.settings = new Settings(undefined, SecureJSON.stringify(userSettings), undefined, undefined);
        }
        return this.settings;
    }


    resetDatabase(callback: () => void) {
        this.databaseTool.initializeWorker(this.initialTemplateDump, this.initialStatements, () => { }, () => {
            this.writeQueryManager.databaseReady(this.databaseTool);
            this.databaseExplorer.refreshAfterRetrievingDBStructure();
            callback();
        })
    }

    showFirstFile() {

        if (this.config.withFileList) {
            let firstFile = this.fileExplorer.selectFirstFileIfPresent();
            this.setFileActive(firstFile);
        } else {
            this.setFileActive(this.currentWorkspace.getFirstFile());
        }

    }

    initScripts() {

        this.fileExplorer?.removeAllFiles();

        this.currentWorkspace = new Workspace("Embedded-Workspace", this, 0);

        let i = 0;
        for (let script of this.scriptList) {
            this.addFile(script);
        }

        if (this.config.withFileList) {
            for (let file of this.currentWorkspace.getFiles()) {
                this.fileExplorer.addFile(file);
            }
        } else {
            this.setFileActive(this.currentWorkspace.getFirstFile());
        }

        this.showFirstFile();

    }



    readConfig($div: JQuery<HTMLElement>) {
        let configJson: string | object = $div.data("sql-online");
        if (configJson != null && typeof configJson == "string") {
            this.config = JSON.parse(configJson.split("'").join('"'));
        } else {
            this.config = {}
        }

        if (this.config.withFileList == null) this.config.withFileList = false;
        if (this.config.withOutput == null) this.config.withOutput = true;
        if (this.config.withErrorList == null) this.config.withErrorList = true;
        if (this.config.withBottomPanel == null) this.config.withBottomPanel = true;
        if (this.config.withDatabaseDiagram == null) this.config.withDatabaseDiagram = true;

        if (!(this.config.withOutput || this.config.withFileList || this.config.withErrorList)) {
            this.config.withBottomPanel = false;
        }

        if (!this.config.withBottomPanel) {
            this.config.withFileList = false;
            this.config.withOutput = false;
            this.config.withErrorList = false;
        }

        if (this.config.databaseURL != null) {
            ['http:', 'https:'].forEach(protocol => {
                if (this.config.databaseURL.startsWith(protocol) && !this.config.databaseURL.startsWith(protocol + "://")) {
                    this.config.databaseURL = this.config.databaseURL.replace(protocol, protocol + "//");
                }
            })
        }

    }

    setFileActive(file: GUIFile) {

        if (!file) return;

        if (this.lastActiveFile) {
            this.lastActiveFile.saveViewState(this.getMonacoEditor());
        }

        if (this.config.withFileList) {
            this.fileExplorer.markAsSelectedButDontInvokeCallback(file);
        }

        this.lastActiveFile = file;

        /**
         * WICHTIG: Die Reihenfolge der beiden Operationen ist extrem wichtig.
         * Falls das Model im readonly-Zustand gesetzt wird, funktioniert <Strg + .>
         * nicht und die Lightbulbs werden nicht angezeigt, selbst dann, wenn
         * später readonly = false gesetzt wird.
         */
        this.getMonacoEditor().updateOptions({
            readOnly: false,
            lineNumbersMinChars: 4
        });

        try {
            this.editor.editor.setModel(file.getMonacoModel());
        } catch (e) {
            console.log("Caught!");
        }

        file.restoreViewState(this.getMonacoEditor());

    }


    readScripts(callback: () => void) {

        let files = this.currentWorkspace.getFiles();
        files.forEach(f => {
            f.getMonacoModel();
            f.setSaved(true);
        })

        let that = this;

        this.indexedDB.getScript(this.config.id, (scriptListJSon) => {
            if (scriptListJSon == null) {
                setTimeout(() => {
                    setInterval(() => {
                        that.saveScripts();
                    }, 1000);
                }, 2000);
                callback();
            } else {

                let scriptList: string[] = JSON.parse(scriptListJSon);
                let countDown = scriptList.length;

                for (let file of files.slice()) {
                    that.fileExplorer?.removeFile(file, false);  // calls MainEmbedded.removeFile subsequently
                }
                that.currentWorkspace.removeAllFiles();
                that.currentWorkspace.moduleStore.clear();
                that.editor.editor.setModel(null);

                for (let name of scriptList) {

                    let scriptId = this.config.id + name;
                    this.indexedDB.getScript(scriptId, (script) => {
                        if (script != null) {

                            script = this.eraseDokuwikiSearchMarkup(script);

                            let file = new GUIFile(this, name, script);
                            file.getMonacoModel();
                            file.setSaved(true);

                            that.fileExplorer?.addFile(file);
                            that.currentWorkspace.addFile(file);
                            that.showResetButton();

                            // console.log("Retrieving script " + scriptId);
                        }
                        countDown--;
                        if (countDown == 0) {
                            setInterval(() => {
                                that.saveScripts();
                            }, 1000);
                            that.showFirstFile();
                            callback();
                        }
                    })

                }


            }


        });

    }

    eraseDokuwikiSearchMarkup(text: string): string {
        return text.replace(/<span class="search\whit">(.*?)<\/span>/g, "$1");
    }

    showResetButton() {
        this.$codeResetButton.fadeIn(1000);
    }


    saveScripts() {

        let files = this.currentWorkspace.getFiles();

        let scriptList: string[] = [];
        let oneNotSaved: boolean = false;

        files.forEach(file => oneNotSaved = oneNotSaved || !file.isSaved());

        if (oneNotSaved) {

            for (let file of files) {
                scriptList.push(file.name);
                let scriptId = this.config.id + file.name;
                this.indexedDB.writeScript(scriptId, file.getText());
                file.setSaved(true);
                // console.log("Saving script " + scriptId);
            }

            this.indexedDB.writeScript(this.config.id, JSON.stringify(scriptList));

        }

    }

    deleteScriptsInDB() {
        this.indexedDB.getScript(this.config.id, (scriptListJSon) => {
            if (scriptListJSon == null) {
                return;
            } else {

                let scriptList: string[] = JSON.parse(scriptListJSon);

                for (let name of scriptList) {

                    let scriptId = this.config.id + name;
                    this.indexedDB.removeScript(scriptId);
                }

                this.indexedDB.removeScript(this.config.id);

            }


        });

    }

    addFile(script: JOScript): GUIFile {

        let file = new GUIFile(this, script.title, script.text);
        file.id = this.currentWorkspace.getFiles().length;

        this.currentWorkspace.addFile(file);

        let that = this;

        file.getMonacoModel().onDidChangeContent(() => {
            that.considerShowingCodeResetButton();
        });

        return file;
    }

    removeFile(file: GUIFile) {
        this.currentWorkspace.removeFile(file);
    }


    initGUI($div: JQuery<HTMLElement>) {

        // let $leftDiv = jQuery('<div class="joe_leftDiv"></div>');

        $div.css({
            "background-image": "none",
            "background-size": "100%"
        })

        let $centerDiv = jQuery('<div class="joe_centerDiv"></div>');

        // let $topDiv = jQuery('<div class="joe_topDiv"></div>');
        // $div.append($topDiv);
        $div.append($centerDiv);

        let $waitDiv = this.makeWaitDiv();
        $div.append($waitDiv);
        this.waitOverlay = new WaitOverlay($waitDiv);

        let $codeResetModalWindow = this.makeCodeResetModalWindow($div);
        let $databaseResetModalWindow = this.makeDatabaseResetModalWindow($div);

        let $rightDiv = this.makeRightDiv();

        let $editorDiv = jQuery('<div class="joe_editorDiv"></div>');
        this.$monacoDiv = jQuery('<div class="joe_monacoDiv"></div>');
        this.$hintDiv = jQuery('<div class="joe_hintDiv jo_scrollable"></div>');
        this.$codeResetButton = jQuery(`<div class="joe_codeResetButton jo_button jo_active" title="${EmbeddedMessages.CodeResetTooltip()}">${EmbeddedMessages.CodeReset()}</div>`);
        this.$databaseResetButton = jQuery(`<div class="joe_databaseResetButton jo_button jo_active" title="${EmbeddedMessages.DatabaseResetTooltip()}">${EmbeddedMessages.DatabaseReset()}</div>`);

        $editorDiv.append(this.$monacoDiv, this.$hintDiv, this.$databaseResetButton);
        this.$monacoDiv.append(this.$codeResetButton);

        // $topDiv.append($editorDiv);

        this.$codeResetButton.hide();

        this.$codeResetButton.on("click", () => { $codeResetModalWindow.show(); })

        this.$databaseResetButton.hide();

        this.$databaseResetButton.on("click", () => { $databaseResetModalWindow.show(); })

        this.$hintDiv.hide();

        let $controlsDiv = jQuery('<div class="joe_controlsDiv"></div>');
        let $bottomDivInner = jQuery('<div class="joe_bottomDivInner"></div>');


        let $bottomDiv = jQuery('<div class="joe_bottomDiv"></div>');
        this.makeBottomDiv($bottomDivInner, $controlsDiv);
        $bottomDiv.append($bottomDivInner);
        if (this.config.withFileList) {
            let $filesDiv = this.makeFilesDiv();
            $bottomDiv.prepend($filesDiv);
            new EmbeddedSlider($filesDiv, false, false, () => { });
            this.fileExplorer = new EmbeddedFileExplorer($filesDiv, this);
        }
        // makeTabs($bottomDivInner);
        $div.append($bottomDiv);

        $div.addClass('joe_javaOnlineDiv');

        this.editor = new Editor(this, false, true);
        this.editor.initGUI(this.$monacoDiv);
        this.$monacoDiv.find('.monaco-editor').css('z-index', '10');

        if ($div.attr('tabindex') == null) $div.attr('tabindex', "0");
        this.actionManager = new ActionManager($div, this);
        this.actionManager.init();

        this.bottomDiv = new BottomDiv(this, $bottomDivInner, $div, this.config.withErrorList, true);
        this.bottomDiv.initGUI();

        this.rightDiv = new RightDiv(this, this.$rightDivInner, this.config.withDatabaseDiagram);

        $centerDiv.append($editorDiv, $bottomDiv)
        $div.append($rightDiv);

        let $rightSideContainer = jQuery('<div class="jo_rightdiv-rightside-container"></div>');
        let $infoButton = jQuery('<div class="jo_button jo_active img_ellipsis" style="margin-right: 10px"></div>');

        $controlsDiv.append($infoButton);

        this.bottomDiv.tabManager.insertIntoHeadingDiv($controlsDiv[0]);

        this.$rightDivInner.append($rightSideContainer);

        new EmbeddedSlider($rightDiv, true, false, () => {
            this.editor.editor.layout();
        }, $centerDiv);

        new EmbeddedSlider($bottomDiv, true, true, () => { this.editor.editor.layout(); });

        $infoButton.on('mouseup', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            openContextMenu([{
                caption: EmbeddedMessages.About(),
                link: "https://learnj.de",
                callback: () => {
                    // nothing to do.
                }
            }], ev.pageX + 2, ev.pageY + 2);
        });


        let $buttonOpen = jQuery('<label type="file" class="img_open-file jo_button jo_active"' +
            `style="margin-right: 8px;" title="${EmbeddedMessages.LoadDump()}"><input type="file" style="display:none"></label>`);

        let that = this;

        let $openInputButton = $buttonOpen.find('input');

        $openInputButton.on('change', (event) => {
            //@ts-ignore
            var files: FileList = event.originalEvent.target.files;
            that.loadDatabaseFromFile(files[0]).then(() => {
                $openInputButton.val(null)
            })
        })

        let $buttonSave = jQuery('<div class="img_save jo_button jo_active"' +
            `style="margin-right: 8px;" title="${EmbeddedMessages.SaveDump()}"></div>`);


        $buttonSave.on('click', () => { that.saveDatabaseToFile() });

        $controlsDiv.append($buttonOpen, $buttonSave);

        // this.resultsetPresenter = new ResultsetPresenter(this, $bottomDivInner);
        this.bottomDiv.resultsetPresenter.addWriteQueryListener(this.writeQueryManager);


        new ProgramControlButtons(this, $controlsDiv);

        setTimeout(() => {
            this.editor.editor.layout();
            this.compiler = new Compiler(this);
            this.startTimer();
        }, 200);


    }

    saveDatabaseToFile() {
        new DatabaseImportExport().saveToFile(this.databaseTool);
    }

    async loadDatabaseFromFile(file: globalThis.File) {
        let dbImportExport = new DatabaseImportExport();
        let db = await dbImportExport.loadFromFile(file, this);
        if (db == null) {
            alert(DatabaseMessages.errorImporting());
            return;
        } else {
            this.databaseTool.initializeWorker(db.binDump, [], (errors) => {
                if (errors.length > 0) {
                    alert(DatabaseMessages.errorsImporting())
                    console.log(errors)
                }
            }, () => {
                this.databaseExplorer.refreshAfterRetrievingDBStructure()
            })
        }
        return;
    }

    makeWaitDiv(): JQuery<HTMLElement> {

        let waitHtml = `
        <div class="bitteWarten">
        <div style="margin-bottom: 30px">
            <div class="bitteWartenText" style="font-size: 20px"></div>
        </div>
        <div>
            <img src="${gridUrl}" alt="" style="height: 40px">
        </div>
        <div class="bitteWartenProgress" style="font-size: 20px"></div>
        </div>
        `;
        return jQuery(waitHtml);
    }


    makeCodeResetModalWindow($parent: JQuery<HTMLElement>): JQuery<HTMLElement> {
        let $window = jQuery(
            `
            <div class="joe_codeResetModal">
            <div style="flex: 1"></div>
            <div style="display: flex">
                <div style="flex: 1"></div>
                <div style="padding-left: 30px;">
                <div style="color: red; margin-bottom: 10px; font-weight: bold">${EmbeddedMessages.Warning()}</div>
                <div>${EmbeddedMessages.CodeResetQuestion()}</div>
                <div>${EmbeddedMessages.CodeResetConsequence()}</div>
                </div>
                <div style="flex: 1"></div>
            </div>
            <div class="joe_codeResetModalButtons">
            <div class="joe_codeResetModalCancel jo_button jo_active">${EmbeddedMessages.Cancel()}</div>
            <div class="joe_codeResetModalOK jo_button jo_active">${EmbeddedMessages.OK()}</div>
            </div>
            <div style="flex: 2"></div>
            </div>
        `
        );

        $window.hide();

        $parent.append($window);

        $parent.find(".joe_codeResetModalCancel").on("click", () => {
            $window.hide();
        });

        $parent.find(".joe_codeResetModalOK").on("click", () => {

            this.initScripts();
            this.deleteScriptsInDB();

            $window.hide();
            this.$codeResetButton.hide();
            this.compileRunsAfterCodeReset = 1;

        });

        return $window;
    }

    makeDatabaseResetModalWindow($parent: JQuery<HTMLElement>): JQuery<HTMLElement> {
        let $window = jQuery(
            `
            <div class="joe_databaseResetModal">
            <div style="flex: 1"></div>
            <div style="display: flex">
                <div style="flex: 1"></div>
                <div style="padding-left: 30px;">
                <div style="color: red; margin-bottom: 10px; font-weight: bold">${EmbeddedMessages.Warning()}</div>
                <div>${EmbeddedMessages.DatabaseResetQuestion()}</div>
                <div>${EmbeddedMessages.DatabaseResetConsequence()}</div>
                </div>
                <div style="flex: 1"></div>
            </div>
            <div class="joe_databaseResetModalButtons">
            <div class="joe_databaseResetModalCancel jo_button jo_active">${EmbeddedMessages.Cancel()}</div>
            <div class="joe_databaseResetModalOK jo_button jo_active">${EmbeddedMessages.OK()}</div>
            </div>
            <div style="flex: 2"></div>
            </div>
        `
        );

        $window.hide();

        $parent.append($window);

        $parent.find(".joe_databaseResetModalCancel").on("click", () => {
            $window.hide();
        });

        $parent.find(".joe_databaseResetModalOK").on("click", () => {

            $window.hide();
            this.resetDatabase(() => {
                this.writeQueryManager.reset();
            });

            this.$databaseResetButton.hide();
            this.compileRunsAfterCodeReset = 1;

        });

        return $window;
    }

    makeFilesDiv(): JQuery<HTMLElement> {


        let $filesDiv: JQuery<HTMLDivElement> = jQuery('<div class="joe_bottomDivFiles"></div>');

        return $filesDiv;
    }

    startTimer() {
        if (this.timerHandle != null) {
            clearInterval(this.timerHandle);
        }

        let that = this;
        this.timerHandle = setInterval(() => {

            that.compileIfDirty();

        }, 500);


    }

    compileIfDirty() {

        if (this.currentWorkspace == null) return;

        if (this.currentWorkspace.moduleStore.isDirty() &&
            this.compiler.compilerStatus != CompilerStatus.compiling && this.getDatabaseTool().databaseStructure != null) {
            try {

                this.compiler.compile(this.currentWorkspace.moduleStore);

                let errors = this.
                    bottomDiv?.errorManager?.showErrors(this.currentWorkspace);

                this.editor.onDidChangeCursorPosition(null); // mark occurrences of symbol under cursor

                this.version++;

            } catch (e) {
                console.error(e);
                this.compiler.compilerStatus = CompilerStatus.error;
            }

        }

    }
    considerShowingCodeResetButton() {
        this.compileRunsAfterCodeReset++;
        if (this.compileRunsAfterCodeReset == 3) {
            this.$codeResetButton.fadeIn(1000);
        }
    }

    makeBottomDiv($bottomDiv: JQuery<HTMLElement>, $buttonDiv: JQuery<HTMLElement>) {

    //     let $tabheadings = jQuery('<div class="jo_tabheadings"></div>');
    //     $tabheadings.css('position', 'relative');
    //     let $thLeftSide = jQuery('<div class="joe_tabheading-right jo_noHeading joe_controlsTabheading"></div>');

    //     $thLeftSide.append($buttonDiv);
    //     $tabheadings.append($thLeftSide);

    //     if (this.config.withErrorList) {
    //         let $thErrors = jQuery('<div class="jo_tabheading jo_active" data-target="jo_errorsTab" style="line-height: 24px">Fehler</div>');
    //         $tabheadings.append($thErrors);
    //     }

    //     if (this.config.withOutput) {
    //         let $thPCode = jQuery('<div class="jo_tabheading jo_resultTabheading" data-target="jo_resultTab" style="line-height: 24px">Ausgabe</div>');
    //         $tabheadings.append($thPCode);
    //     }

    //     // let $thRuntimeError = jQuery('<div class="jo_tabheading jo_runtimeerrorsTabheading" data-target="jo_runtimeerrorsTab" style="line-height: 24px">DB-Fehler</div>');
    //     // $tabheadings.append($thRuntimeError);

    //     let $thHistory = jQuery('<div class="jo_tabheading jo_historyTabheading" data-target="jo_historyTab" style="line-height: 24px">History</div>');
    //     $tabheadings.append($thHistory);

    //     let $thRightSide = jQuery('<div class="joe_tabheading-right jo_noHeading joe_paginationHeading"><div class="jo_pagination"></div></div>');
    //     $tabheadings.append($thRightSide);

    //     $bottomDiv.append($tabheadings);

    //     let $tabs = jQuery('<div class="jo_tabs jo_scrollable"></div>');

    //     if (this.config.withErrorList) {
    //         let $tabError = jQuery('<div class="jo_active jo_scrollable jo_errorsTab"></div>');
    //         $tabs.append($tabError);
    //     }

    //     if (this.config.withOutput) {
    //         let $tabPCode = jQuery(`<div class="jo_editorFontSize jo_resultTab">
    //         <div class="jo_result-inner">
    //             <div class="jo_result-header"></div>
    //             <div class="jo_scrollable jo_result-body"></div>
    //         </div>
    //         </div>
    // `);
    //         $tabs.append($tabPCode);
    //     }

    //     // let $tabRtErrors = jQuery('<div class="jo_scrollable jo_runtimeerrorsTab"></div>');
    //     // $tabs.append($tabRtErrors);

    //     let $tabHistory = jQuery('<div class="jo_scrollable jo_historyTab"></div>');
    //     $tabs.append($tabHistory);


    //     $bottomDiv.append($tabs);

    }

    makeRightDiv(): JQuery<HTMLElement> {

        let $rightDiv = jQuery('<div class="joe_rightDiv"></div>');
        this.$rightDivInner = jQuery('<div class="joe_rightDivInner"></div>');
        $rightDiv.append(this.$rightDivInner);

        return $rightDiv;
    }

    getSemicolonAngel(): SemicolonAngel {
        return this.semicolonAngel;
    }

}


