import { ClassData, UserData, Workspaces, type GuiState, type WorkspaceData } from "../communication/Data.js";
import { NetworkManager } from "../communication/NetworkManager.js";
import { Compiler, CompilerStatus } from "../compiler/Compiler.js";
import { Module } from "../compiler/parser/Module.js";
import { SemicolonAngel } from "../compiler/parser/SemicolonAngel.js";
import { DatabaseTool } from "../sqljs-worker/DatabaseTools.js";
import { checkIfMousePresent, findGetParameter, getCookieValue } from "../../tools/HtmlTools.js";
import { Workspace } from "../workspace/Workspace.js";
import type { SerializedDatabaseDiagram } from "./gui/diagrams/DatabaseDiagram.js";
import { ActionManager } from "./gui/ActionManager.js";
import { BottomDiv } from "./gui/BottomDiv.js";
import { DatabaseExplorer } from "./gui/DatabaseExplorer.js";
import { Editor } from "./gui/Editor.js";
import { Formatter } from "./gui/Formatter.js";
import { Helper } from "./gui/Helper.js";
import { HistoryViewer } from "./gui/HistoryViewer.js";
import { MainMenu } from "./gui/MainMenu.js";
import { ProgramControlButtons } from "./gui/ProgramControlButtons.js";
import { ProjectExplorer } from "./gui/ProjectExplorer.js";
import { ResultsetPresenter } from "./gui/ResultsetPresenter.js";
import { RightDiv } from "./gui/RightDiv.js";
import { Sliders } from "./gui/Sliders.js";
import { TeacherExplorer } from "./gui/TeacherExplorer.js";
import { ThemeManager } from "./gui/ThemeManager.js";
import { ViewModeController } from "./gui/ViewModeController.js";
import { WaitOverlay } from "./gui/WaitOverlay.js";
import { Login } from "./Login.js";
import { MainBase } from "./MainBase.js";

import * as monaco from 'monaco-editor';
import { NewNotifier } from "../communication/NewNotifier.js";
import { setCookie } from "../../tools/HttpTools.js";
import jQuery from "jquery";
import type { PruefungManagerForStudents } from "./pruefung/PruefungManagerForStudents.js";
import { PushClientManager } from "../communication/pushclient/PushClientManager.js";
import type { GUIFile } from "../compiler/parser/GUIFile.js";
import type { Settings } from "../settings/Settings.js";
import { WindowStateManager } from "./gui/WindowStateManager.js";
import { LanguageManager } from "../../tools/language/LanguageManager.js";

export class Main implements MainBase {

    workspaceList: Workspace[] = [];
    workspacesOwnerId: number;

    // monaco_editor: monaco.editor.IStandaloneCodeEditor;
    editor: Editor;
    currentWorkspace: Workspace;
    projectExplorer: ProjectExplorer;
    teacherExplorer: TeacherExplorer;
    networkManager: NetworkManager;
    actionManager: ActionManager;
    mainMenu: MainMenu;

    pruefungManagerForStudents: PruefungManagerForStudents;

    login: Login;

    compiler: Compiler;

    semicolonAngel: SemicolonAngel;

    bottomDiv: BottomDiv;

    startupComplete = 2;
    waitForGUICallback: () => void;

    version: number = 0;

    timerHandle: any;

    user: UserData;
    gui_state_dirty: boolean = false;

    themeManager: ThemeManager;

    languagemanager: LanguageManager;

    rightDiv: RightDiv;

    viewModeController: ViewModeController;

    databaseTool: DatabaseTool;

    databaseExplorer: DatabaseExplorer;

    // resultsetPresenter: ResultsetPresenter;

    notifier: NewNotifier;

    waitOverlay: WaitOverlay = new WaitOverlay(jQuery('.bitteWarten'));

    settings: Settings;

    windowStateManager: WindowStateManager = new WindowStateManager(this);

    guiState: GuiState;

    isProduction: boolean = false;

    initGUI() {

        checkIfMousePresent();

        this.languagemanager = new LanguageManager(this, document.body);
        this.languagemanager.initBeforeLogin();

        this.login = new Login(this);

        let singleUseToken = findGetParameter("singleUseToken");


        if (singleUseToken) {
            this.login.initGUI();
            this.login.loginWithVidis(singleUseToken);
        } else {
            this.login.initGUI();
        }


        this.databaseTool = new DatabaseTool(this);

        this.actionManager = new ActionManager(null, this);
        this.actionManager.init();

        let sliders = new Sliders(this);
        sliders.initSliders();

        this.checkStartupComplete();

        this.themeManager = new ThemeManager(document.body);
        this.themeManager.switchTheme("dark");  // ViewModeController switches to the user's theme after login

        this.semicolonAngel = new SemicolonAngel(this);

        this.notifier = new NewNotifier(this);

    }


    initEditor() {
        this.editor = new Editor(this, true, false);
        new Formatter().init();
        // this.monaco_editor = 
        this.editor.initGUI(jQuery('#editor'));

        let that = this;
        jQuery(window).on('resize', (event) => {
            jQuery('#bottomdiv-outer').css('height', '450px');
            jQuery('#editor').css('height', (window.innerHeight - 450 - 30 - 2) + "px");
            that.editor.editor.layout();
            jQuery('#editor').css('height', "");

        });

        jQuery(window).trigger('resize');

        this.checkStartupComplete();
    }

    initTeacherExplorer(classdata: ClassData[]) {
        this.teacherExplorer = new TeacherExplorer(this, classdata);
        this.teacherExplorer.initGUI();
    }


    checkStartupComplete() {
        this.startupComplete--;
        if (this.startupComplete == 0) {
            this.start();
        }
    }

    start() {

        if (this.waitForGUICallback != null) {
            this.waitForGUICallback();
        }

        let that = this;
        setTimeout(() => {
            that.getMonacoEditor().layout();
        }, 200);

        this.compiler = new Compiler(this);

        this.startTimer();

        // pagehide is more reliable than unload (mobile, bfcache); unload stays as fallback. Both are guarded to run only once.
        let leavingPageHandled = false;
        let handleLeavingPage = () => {
            if (leavingPageHandled) return;

            if (navigator.sendBeacon && that.user != null) {
                leavingPageHandled = true;
                // Not awaited on purpose: the beacon is queued synchronously, anything after an await might not run anymore.
                that.networkManager.sendUpdatesAsync(false, true);

                PushClientManager.getInstance().close();
            }
        };

        window.addEventListener('pagehide', handleLeavingPage);
        jQuery(window).on('unload', handleLeavingPage);

        // The session has been ended by the beacon, so a page restored from the bfcache needs a fresh login.
        window.addEventListener('pageshow', (event) => {
            if (event.persisted) location.reload();
        });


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
            this.compiler.compilerStatus != CompilerStatus.compiling) {
            try {

                this.compiler.compile(this.currentWorkspace.moduleStore);

                let errors = this.bottomDiv?.errorManager?.showErrors(this.currentWorkspace);
                this.projectExplorer.renderErrorCount(this.currentWorkspace, errors);

                this.editor.onDidChangeCursorPosition(null); // mark occurrences of symbol under cursor

                if (this.projectExplorer) {
                    this.version++;
                }

            } catch (e) {
                console.error(e);
                this.compiler.compilerStatus = CompilerStatus.error;
            }

        }

    }

    removeWorkspace(w: Workspace) {
        this.workspaceList.splice(this.workspaceList.indexOf(w), 1);
    }

    restoreWorkspaces(workspaces: Workspaces) {

        this.workspaceList = [];
        this.currentWorkspace = null;
        // this.monaco.setModel(monaco.editor.createModel("Keine Datei vorhanden." , "text"));
        this.getMonacoEditor().updateOptions({ readOnly: true });

        let currentWorkspace: Workspace = null;

        for (let ws of workspaces.workspaces) {

            let workspace: Workspace = Workspace.restoreFromData(ws, this);
            this.workspaceList.push(workspace);
            if (ws.id == this.user.currentWorkspace_id && !ws.isFolder) {
                currentWorkspace = workspace;
            }
        }

        this.projectExplorer.renderWorkspaces(this.workspaceList);

        if (currentWorkspace == null && this.workspaceList.length > 0) {
            for (let ws of this.workspaceList) {
                if (!ws.isFolder) {
                    currentWorkspace = this.workspaceList[0];

                    break;
                }
            }
        }

        if (currentWorkspace != null) {
            this.projectExplorer.setWorkspaceActive(currentWorkspace, null, true);
        }

        if (this.workspaceList.length == 0) {

            Helper.showHelper("newDatabaseHelper", this, jQuery(this.projectExplorer.workspaceTreeview.addFolderButton.parent));

        }


    }

    createNewWorkspace(name: string, owner_id: number): Workspace {
        return new Workspace(name, this, owner_id);
    }

    restoreWorkspaceFromData(workspaceData: WorkspaceData): Workspace {
        return Workspace.restoreFromData(workspaceData, this);
    }

    /** neither teacher nor admin nor school admin: protected files are protected from this user */
    isStudent(): boolean {
        return !(this.user?.is_teacher || this.user?.is_admin || this.user?.is_schooladmin);
    }

    isEmbedded(): boolean {
        return false;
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

    getCurrentlyEditedFile(): GUIFile {
        return this.currentWorkspace?.getCurrentlyEditedModule()?.file;
    }

    getCurrentlyEditedModule(): Module {
        return this.currentWorkspace?.getCurrentlyEditedModule();
    }

    getActionManager(): ActionManager {
        return this.actionManager;
    }

    getCompiler(): Compiler {
        return this.compiler;
    }

    setFileActive(file: GUIFile) {
        this.projectExplorer.setFileActive(file);
    }

    getSemicolonAngel(): SemicolonAngel {
        return this.semicolonAngel;
    }

    getDatabaseTool(): DatabaseTool {
        return this.databaseTool;
    }

    loadDatabaseDiagram(workspace: Workspace): SerializedDatabaseDiagram | undefined {
        return workspace.settings.databaseDiagram;
    }

    saveDatabaseDiagram(workspace: Workspace, diagram: SerializedDatabaseDiagram): void {
        workspace.settings.databaseDiagram = diagram;
        // A teacher may rearrange the diagram of a student's workspace, but this doesn't change the student's diagram.
        if (workspace.owner_id == this.user?.id && !workspace.readonly) workspace.saved = false;
    }

    getDatabaseExplorer(): DatabaseExplorer {
        return this.databaseExplorer;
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

    getSettings(): Settings {
        return this.settings;
    }

    /**
     * Builds the GUI. This isn't possible before login, because the language is one of the user's settings.
     */
    startupAfterLogin() {
        this.languagemanager.initAfterLogin();

        this.bottomDiv = new BottomDiv(this, jQuery('#bottomdiv-outer>.jo_bottomdiv-inner'), jQuery('body'), true, false);
        this.networkManager = new NetworkManager(this, this.bottomDiv.$updateTimer);

        this.rightDiv = new RightDiv(this, jQuery('#rightdiv-inner'));
        this.databaseExplorer = new DatabaseExplorer(this, this.rightDiv.$dbTreeDiv);

        this.viewModeController = new ViewModeController(jQuery("#view-mode"), this);
        new ProgramControlButtons(this, jQuery('#controls'));

        this.bottomDiv.initGUI();

        this.mainMenu = new MainMenu(this);
        this.projectExplorer = new ProjectExplorer(this, jQuery('#leftpanel>.jo_projectexplorer'));
        this.projectExplorer.initGUI();
        this.initEditor();
        this.getMonacoEditor().updateOptions({ readOnly: true });

    }

}

