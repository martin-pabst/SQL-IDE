import { MainEmbedded } from "../../embedded/MainEmbedded.js";
import { copyTextToClipboard, openContextMenu } from "../../../tools/HtmlTools.js";
import { Main } from "../Main.js";
import { MainBase } from "../MainBase.js";
import jQuery from "jquery";
import { Tab, TabManager } from "../../../tools/TabManager.js";
import '/assets/css/writehistorytab.css'
import { GuiMessages } from "./language/GuiMessages.js";

type HistoryPanelEntry = {
    statement: string;
    index: number;      // 1-based position of the statement in the database's statement list
    $div: JQuery<HTMLDivElement>;
    $rollbackButton: JQuery<HTMLDivElement>;
}

export class HistoryViewer {

    panelEntries: HistoryPanelEntry[] = [];
    tab: Tab;

    constructor(private main: MainBase, private tabManager: TabManager) {

        this.tab = new Tab('History', "Write History", ["jo_scrollable", "jo_historyTab"])
        tabManager.addTab(this.tab);

    }

    clear() {
        this.tab.bodyDiv.innerHTML = "";
        this.panelEntries = [];
        this.updateRollbackButtons();
    }

    clearAndShowStatements(statements: string[]) {
        this.clear();
        this.appendStatements(statements);
    }

    appendStatements(statements: string[]) {
        statements.forEach(stmt => {
            let panelEntry = this.makePanelEntry(stmt, this.panelEntries.length + 1);
            this.tab.bodyDiv.prepend(panelEntry.$div[0]);
            this.panelEntries.unshift(panelEntry);
        })

        this.updateRollbackButtons();
    }

    /**
     * The server refuses to roll back the first rollback_protected_statements statements of a database
     * (e.g. the statements that build the database of a Prüfung). The embedded version has no such protection.
     */
    getRollbackProtectedStatementCount(): number {
        if (this.main.isEmbedded()) return 0;
        return this.main.getCurrentWorkspace()?.database?.rollback_protected_statements ?? 0;
    }

    canRollback(): boolean {
        return this.panelEntries.length > this.getRollbackProtectedStatementCount();
    }

    /**
     * Only the newest statement can be rolled back, and only if it is not protected.
     * Updates the rollback buttons in this tab and the rollback button next to the start button accordingly.
     */
    updateRollbackButtons() {
        let protectedCount = this.getRollbackProtectedStatementCount();
        let canRollback = this.canRollback();

        this.panelEntries.forEach((pe, i) => {
            let isProtected = pe.index <= protectedCount;
            pe.$rollbackButton.toggleClass('jo_rollbackProtected', isProtected);
            pe.$rollbackButton.attr('title', isProtected ? GuiMessages.RollbackProtected() : "Rollback");
            pe.$rollbackButton.toggleClass('jo_active', i == 0 && canRollback);
        });

        this.main.getActionManager().setActive("rollback", canRollback);
    }

    makePanelEntry(statement: string, index: number): HistoryPanelEntry {
        let $div = <JQuery<HTMLDivElement>>jQuery(`<div class="jo_panelEntry"></div>`);
        let $index = jQuery(`<div class="jo_panelEntryIndex">${index}.</div>`);
        let $text = jQuery(`<div class="jo_panelEntryText"></div>`);
        let t: string = statement.substring(0, Math.min(400, statement.length));
        if (statement.length > 400) {
            t += "...";
        }
        $text.text(t);
        let $copybutton = <JQuery<HTMLDivElement>>jQuery(`<div class="img_copy jo_panelEntryCopyButton jo_active jo_button" title="In die Zwischenablage kopieren"></div>`)
        let $rollbackbutton = <JQuery<HTMLDivElement>>jQuery(`<div class="img_undo jo_panelEntryRollbackButton jo_button" title="Rollback"></div>`)
        let that = this;

        $copybutton.on('click', () => {
            copyTextToClipboard(statement);
        })

        let mousePointer = window.PointerEvent ? "pointer" : "mouse";

        $rollbackbutton.on(mousePointer + 'up', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            // rollback always removes the newest statement, so only its button may trigger it (and only if it's not protected)
            if (!$rollbackbutton.hasClass('jo_active')) return;
            this.confirmAndRollback(ev.pageX + 2, ev.pageY + 2);
        })

        $div.append($index, $text, $copybutton, $rollbackbutton);
        return {
            $div: $div,
            statement: statement,
            index: index,
            $rollbackButton: $rollbackbutton
        }
    }

    /**
     * Shows a confirmation menu at page coordinates (x, y) and rolls back the last writing
     * statement if the user confirms.
     */
    confirmAndRollback(x: number, y: number) {
        openContextMenu([{
            caption: "Abbrechen",
            callback: () => {
            }
        }, {
            caption: "Ich bin mir sicher: rollback!",
            color: "#ff6060",
            callback: () => {
                this.rollback();
            }
        }], x, y);
    }

    rollback() {
        if (!this.canRollback()) return;

        if (this.main.isEmbedded()) {
            this.rollbackEmbedded();
        } else {
            let main: Main = <Main>this.main;
            main.networkManager.rollback((error: string, rollbackLocalNeeded: boolean) => {
                if (error == null && rollbackLocalNeeded) {
                    this.rollbackLocal();
                }
            });
        }


    }

    rollbackLocal(new_version?: number) {
        let database = this.main.getCurrentWorkspace().database;
        if (new_version == null) new_version = database.version - 1;

        // The server broadcasts a rollback to all clients of the database, including the one that triggered it,
        // so this method may be called a second time for a rollback that has already been done.
        if (database.version <= new_version) return;

        while (database.version > new_version) {
            database.statements.pop();
            database.version--;
        }

        // remove the history entries right away (not after reinitializing the worker), so that statements
        // which arrive in the meantime are appended with the right index
        this.removeEntriesBeyond(database.statements.length);

        this.main.getDatabaseTool().initializeWorker(database.templateDump, database.statements, () => {

        }, () => {
            this.main.getDatabaseExplorer().refreshAfterRetrievingDBStructure();
        })
    }

    /**
     * Removes the entries of all statements after the first statementCount statements.
     */
    private removeEntriesBeyond(statementCount: number) {
        while (this.panelEntries.length > 0 && this.panelEntries[0].index > statementCount) {
            this.panelEntries.shift().$div.remove();
        }
        this.updateRollbackButtons();
    }

    rollbackEmbedded() {
        let main: MainEmbedded = <MainEmbedded>this.main;
        main.writeQueryManager.rollback();
        this.removeEntriesBeyond(main.writeQueryManager.writtenStatements.length);

        this.main.getDatabaseTool().initializeWorker(main.initialTemplateDump,
            main.initialStatements.concat(main.writeQueryManager.writtenStatements), () => { },
            () => {
                this.main.getDatabaseExplorer().refreshAfterRetrievingDBStructure();
            })
    }

}