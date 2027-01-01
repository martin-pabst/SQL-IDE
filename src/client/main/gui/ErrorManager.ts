import { Workspace } from "../../workspace/Workspace.js";
import { Error } from "../../compiler/lexer/Lexer.js";
import { Module } from "../../compiler/parser/Module.js";
import { Main } from "../Main.js";
import { MainBase } from "../MainBase.js";
import jQuery from "jquery";
import * as monaco from 'monaco-editor'
import type { GUIFile } from "../../compiler/parser/GUIFile.js";
import { Tab, type TabManager } from "../../../tools/TabManager.js";
import '/assets/css/errortab.css'
import { messageToHtml, messageToText } from "../../../tools/StringTools.js";
import { GuiMessages } from "./language/GuiMessages.js";


export class ErrorManager {

    oldDecorations: string[] = [];
    oldErrorDecorations: string[] = [];
    $errorDiv: JQuery<HTMLElement>;

    minimapColor: {[key: string]:string } = {};

    tab: Tab;

    lightBulbOnClickFunctionList: {class: string, onClickFunction: () => void, title: string}[] = [];

    constructor(private main: MainBase, tabManager: TabManager) {
        this.minimapColor["error"] = "#bc1616";
        this.minimapColor["warning"] = "#cca700";
        this.minimapColor["info"] = "#75beff";

        this.tab = new Tab('Errors', GuiMessages.Errors(), ["jo_scrollable", "jo_editorFontSize", "jo_errorsTab"])
        tabManager.addTab(this.tab);
        this.$errorDiv = jQuery(this.tab.bodyDiv);
    }

    showErrors(workspace: Workspace): Map<GUIFile, number> {

        this.main.getResultsetPresenter().showErrorDecorations([]);

        this.lightBulbOnClickFunctionList = [];

        let errorCountMap: Map<GUIFile, number> = new Map();

        this.$errorDiv.empty();

        let hasErrors = false;

        let ms = workspace.moduleStore;
        let editor: monaco.editor.IStandaloneCodeEditor = this.main.getMonacoEditor();

        for (let m of ms.getModules()) {
            let markers: monaco.editor.IMarkerData[] = [];
            let decorations: monaco.editor.IModelDeltaDecoration[] = [];
            let $errorList: JQuery<HTMLElement>[] = [];

            let errors = m.getSortedAndFilteredErrors();
            errorCountMap.set(m.file, m.getErrorCount());

            if (m.file?.isHiddenFromUser()) {
                if (this.showErrorsOfHiddenFile(m)) hasErrors = true;
                continue;
            }

            for (let error of errors) {

                let linesDecorationsClassName: string;
                let borderLeftClass: string;
                let minimapColor: string = this.minimapColor[error.level];

                switch (error.level) {
                    case "error": linesDecorationsClassName = 'jo_revealErrorLine'; borderLeftClass = "jo_borderLeftError"; break;
                    case "warning": linesDecorationsClassName = 'jo_revealWarningLine'; borderLeftClass = "jo_borderLeftWarning"; break;
                    case "info": linesDecorationsClassName = 'jo_revealInfoLine'; borderLeftClass = "jo_borderLeftInfo"; break;
                }

                // if (error.quickFix != null) {
                //     let quickFix = error.quickFix;
                //     let lightBulbClass = "lb_" + Math.trunc(Math.random() * 1000000);
                //     linesDecorationsClassName = 'jo_yellowLightBulb ' + borderLeftClass + " " + lightBulbClass;

                //     this.lightBulbOnClickFunctionList.push({class: '.' + lightBulbClass, 
                //     onClickFunction: () => {

                //         let edits = quickFix.editsProvider(m.model.uri);
                //         editor.executeEdits("", edits.map((edit) => {
                //             let r = edit.edit.range;
                //             return {
                //                 range: new monaco.Range(r.startLineNumber, r.startColumn, r.endLineNumber, r.endColumn),
                //                 text: edit.edit.text,
                //                 forceMoveMarkers: true
                //             }
                //         }
                //         ));

                //     },
                //     title: quickFix.title
                // })


                // }

                this.processError(error, m, $errorList);

                let severity: monaco.MarkerSeverity;
                switch (error.level) {
                    case "error": severity = monaco.MarkerSeverity.Error; break;
                    case "warning": severity = monaco.MarkerSeverity.Warning; break;
                    case "info": severity = monaco.MarkerSeverity.Info; break;
                }

                markers.push({
                    startLineNumber: error.position.line,
                    startColumn: error.position.column,
                    endLineNumber: error.position.endLine ?? error.position.line,
                    endColumn: error.position.endColumn ?? error.position.column + error.position.length,
                    message: messageToText(error.text),
                    severity: severity,
                    //@ts-ignore
                    relatedInformation: error.quickFix
                });

                decorations.push({
                    range: {
                        startLineNumber: error.position.line,
                        startColumn: error.position.column,
                        endLineNumber: error.position.line,
                        endColumn: error.position.column + error.position.length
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

            monaco.editor.setModelMarkers(m.file.getMonacoModel(), 'test', markers);
            m.oldErrorDecorations = m.file.getMonacoModel().deltaDecorations(m.oldErrorDecorations, decorations);

            // decorations used when user clicks on error in error-list:
            this.oldDecorations = this.main.getMonacoEditor().deltaDecorations(this.oldDecorations, []);


            if ($errorList.length > 0 && this.$errorDiv.length > 0) {
                hasErrors = true;
                let $file = jQuery('<div class="jo_error-filename">' + m.file.name + '&nbsp;</div>');
                this.$errorDiv.append($file);
                for (let $error of $errorList) {
                    this.$errorDiv.append($error);
                }
            }

        }

        if (!hasErrors && this.$errorDiv.length > 0) {
            this.$errorDiv.append(jQuery(`<div class="jo_noErrorMessage">${GuiMessages.NoErrors()}</div>`));
        }

        this.registerLightbulbOnClickFunctions();

        this.main.getResultsetPresenter().showRuntimeErrorsAgain();

        return errorCountMap;

    }

    /**
     * Files hidden from the user (read-protected): only error messages are shown, neither positions nor links nor
     * warnings.
     * @returns true if there are errors
     */
    private showErrorsOfHiddenFile(m: Module): boolean {
        let errors = m.getSortedAndFilteredErrors().filter(error => error.level == "error");
        if (errors.length == 0 || this.$errorDiv.length == 0) return false;

        this.$errorDiv.append(jQuery('<div class="jo_error-filename"></div>').text(m.file.name));
        for (let error of errors) {
            let $div = jQuery('<div class="jo_error-line jo_error-hiddenFile"></div>');
            $div.append(jQuery('<div class="jo_error-text"></div>').html(messageToHtml(error.text)));
            this.$errorDiv.append($div);
        }
        return true;
    }

    registerLightbulbOnClickFunctions() {

        let that = this;
        setTimeout(() => {
            for(let locf of that.lightBulbOnClickFunctionList){
                    jQuery(locf.class).off('click', locf.onClickFunction);
                    jQuery(locf.class).on('click', locf.onClickFunction).attr('title', locf.title);
            }            
        }, 500);


    }

    processError(error: Error, m: Module, $errorDivs: JQuery<HTMLElement>[]) {

        let $div = jQuery('<div class="jo_error-line"></div>');
        let $lineColumn = jQuery('<span class="jo_error-position">[' + GuiMessages.LineShort() + '&nbsp;<span class="jo_linecolumn">' + error.position.line + '</span>' +
            ' ' + GuiMessages.ColumnShort() + '&nbsp;<span class="jo_linecolumn">' + error.position.column + '</span>]</span>:&nbsp;');
        let category = "";
        switch (error.level) {
            case "error": break;
            case "warning": category = `<span class="jo_warning_category">${GuiMessages.Warning()} </span>`; break;
            case "info": category = `<span class="jo_info_category">${GuiMessages.Info()} </span>`; break;
        }
        let $message = jQuery('<div class="jo_error-text">' + category + messageToHtml(error.text) + "</div>");

        $div.append($lineColumn).append($message);

        let that = this;
        $div.on("mousedown", (ev) => {
            this.$errorDiv.find('.jo_error-line').removeClass('jo_active');
            $div.addClass('jo_active');
            that.showError(m, error);
        });

        $errorDivs.push($div);
    }

    showError(m: Module, error: Error) {

        if (this.main instanceof Main) {
            if (m.file != this.main.projectExplorer.getCurrentlyEditedFile()) {
                this.main.projectExplorer.setFileActive(m.file);
            }
        }
        let position = error.position;
        let range = {
            startColumn: position.column, startLineNumber: position.line,
            endColumn: position.column + position.length, endLineNumber: position.line
        };

        this.main.getMonacoEditor().revealRangeInCenter(range);

        let className: string = "";
        switch (error.level) {
            case "error": className = "jo_revealError"; break;
            case "warning": className = "jo_revealWarning"; break;
            case "info": className = "jo_revealInfo"; break;
        }


        this.oldDecorations = this.main.getMonacoEditor().deltaDecorations(this.oldDecorations, [
            {
                range: range,
                options: { className: className }

            }
        ]);


    }

    clearErrors() {
        this.$errorDiv.empty();
    }


}