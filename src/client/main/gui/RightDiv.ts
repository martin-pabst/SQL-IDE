import { DOM } from "../../../tools/DOM.js";
import { Tab, TabManager } from "../../../tools/TabManager.js";
import { MainBase } from "../MainBase.js";
import jQuery from "jquery";
import { DatabaseDiagram } from "./diagrams/DatabaseDiagram.js";
import { DatabaseDiagramMessages } from "./diagrams/DatabaseDiagramMessages.js";
import { GuiMessages } from "./language/GuiMessages.js";

export class RightDiv {

    isWholePage: boolean = false;

    tabManager: TabManager;

    /** DatabaseExplorer renders the tables in here */
    $dbTreeDiv: JQuery<HTMLElement>;

    databaseDiagram: DatabaseDiagram | undefined;

    constructor(private main: MainBase, public $rightDiv: JQuery<HTMLElement>, withDatabaseDiagram: boolean = true) {

        this.initTabs(withDatabaseDiagram);

        let that = this;
        let rightdiv_width: string = "100%";
        $rightDiv.find('.jo_whole-window').on("click", () => {

            that.isWholePage = !that.isWholePage;
            
            let $wholeWindow = jQuery('.jo_whole-window');

            if (!that.isWholePage) {
                jQuery('#code').css('display', 'flex');
                jQuery('#rightdiv').css('width', rightdiv_width);
                // jQuery('#run').css('width', '');
                $wholeWindow.removeClass('img_whole-window-back');
                $wholeWindow.addClass('img_whole-window');
                jQuery('#controls').insertAfter(jQuery('#view-mode'));
                $wholeWindow.attr('title', 'Auf Fenstergröße vergrößern');
                jQuery('.jo_graphics').trigger('sizeChanged');
            } else {
                jQuery('#code').css('display', 'none');
                rightdiv_width = jQuery('#rightdiv').css('width');
                jQuery('#rightdiv').css('width', '100%');
                $wholeWindow.removeClass('img_whole-window');
                $wholeWindow.addClass('img_whole-window-back');
                // that.adjustWidthToWorld();
                jQuery('.jo_control-container').append(jQuery('#controls'));
                $wholeWindow.attr('title', 'Auf normale Größe zurückführen');
                jQuery('.jo_graphics').trigger('sizeChanged');
            }
        });

    }

    private initTabs(withDatabaseDiagram: boolean) {
        this.tabManager = new TabManager(this.$rightDiv[0]);

        let treeTab = new Tab('DatabaseTree', GuiMessages.DatabaseTree(), ["jo_editorFontSize"]);
        this.$dbTreeDiv = jQuery(DOM.makeDiv(treeTab.bodyDiv, "jo_db_tree", "jo_scrollable"));
        this.tabManager.addTab(treeTab);

        if (withDatabaseDiagram) {
            let diagramTab = new Tab('DatabaseDiagram', DatabaseDiagramMessages.TabHeading(), ["jo_databaseDiagramTab"]);
            this.tabManager.addTab(diagramTab);
            this.databaseDiagram = new DatabaseDiagram(diagramTab.bodyDiv, this.main);
            diagramTab.onShow = () => this.databaseDiagram.onShow();
            diagramTab.onHide = () => this.databaseDiagram.onHide();
        }

        // otherwise the tab headings would cover the button
        let wholeWindowButton = this.$rightDiv.find('.jo_whole-window')[0];
        if (wholeWindowButton) this.tabManager.insertIntoRightDiv(wholeWindowButton);

        this.tabManager.setActive(treeTab);
    }

}