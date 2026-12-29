import { MainBase } from "../MainBase.js";
import { Table} from "../../compiler/parser/SQLTable.js";
import { quoteIdentifier } from "../../compiler/parser/SQLQuoting.js";
import { DatabaseStructure } from "../../sqljs-worker/DatabaseTools.js";
import { downloadFile, openContextMenu } from "../../../tools/HtmlTools.js";
import jQuery from "jquery";
import { CsvExporter } from "./CsvExporter.js";
import { IconButtonComponent } from "../../../tools/components/IconButtonComponent.js";
import { isTableEditorAvailable } from "./TableViewSettings.js";
import { TableEditorMessages } from "./language/TableEditorMessages.js";
import { DatabaseMessages } from "./language/DatabaseMessages.js";

export class DatabaseExplorer {

    collapsedTables: Map<string, boolean> = new Map();

    constructor(private main: MainBase, public $mainDiv: JQuery<HTMLElement>) {
        this.updateEditButtons();
    }

    /**
     * The buttons to edit tables are hidden if the table editor isn't available.
     */
    updateEditButtons() {
        this.$mainDiv.toggleClass('jo_withoutTableEditor', !isTableEditorAvailable(this.main));
    }

    refresh() {

        let dbTool = this.main.getDatabaseTool();

        dbTool.retrieveDatabaseStructure((dbstructure: DatabaseStructure) => {
            this.refreshAfterRetrievingDBStructure();
        });

    }

    clear() {
        this.$mainDiv.empty();
    }

    refreshAfterRetrievingDBStructure() {
        let dbTool = this.main.getDatabaseTool();
        let workspace = this.main.getCurrentWorkspace();
        if (workspace != null) {
            for (let m of workspace.moduleStore.getModules()) {
                m.setDirty(true);
            }
        }

        let tables = Table.fromTableStructureList(dbTool.databaseStructure.tables);

        this.$mainDiv.empty();

        for (let table of tables) {
            if (table.identifier != "sqlite_sequence") {
                let $table = this.renderTable(table);
                this.$mainDiv.append($table);
            }
        }

        this.main.getBottomDiv()?.tableEditor?.onDatabaseChanged();
        this.main.getRightDiv()?.databaseDiagram?.onDatabaseChanged();
    }

    renderTable(table: Table): JQuery<HTMLElement> {
        let isCollapsed = this.collapsedTables.get(table.identifier) != null;

        let $table = jQuery(
            `<div class="jo_table">
           <div class="jo_tableheader">
              <div class="${isCollapsed ? 'img_tree-collapsed' : 'img_tree-expanded'} jo_treeswitch jo_button jo_active"></div>
              <div class="jo_tableheaderlink">
                <div class="jo_tableicon ${table.type == "table" ? "img_table" : "img_view"}"></div>
                <div class="jo_tableidentifier" title="${DatabaseMessages.showTable()}">${table.identifier}</div></div><div class="jo_tablesize">(${table.type == "view" ? DatabaseMessages.view() + ", " : ""}${DatabaseMessages.recordCount(table.size)})</div>
              </div>
            </div>
        </div>`);


        const $tableHeader = $table.find('.jo_tableheader');

        if (table.type == "table") {
            // between table icon and identifier
            let editButton = new IconButtonComponent($table.find('.jo_tableheaderlink')[0], "img_edit", (event: PointerEvent) => {
                if (event.button == 0) this.main.getBottomDiv().tableEditor.showTable(table.identifier);
            }, TableEditorMessages.EditTable());
            editButton.divElement.classList.add('jo_editTableButton');
            $table.find('.img_table').after(editButton.divElement);
        }

        $tableHeader[0].addEventListener("contextmenu", (e) => { e.preventDefault() });

        $tableHeader.on('pointerup', (e) => {
            if (e.button == 0) this.main.getResultsetPresenter().showTable(table);
            if (e.button == 2) {
                openContextMenu([
                    {
                        caption: DatabaseMessages.csvExport(),
                        callback: () => {
                            this.csvExport(table);
                        }
                    },
                                        {
                        caption: DatabaseMessages.dropTable(),
                        callback: () => {
                            this.dropTable(table);
                        }
                    },
                    {
                        caption: DatabaseMessages.cancel(),
                        callback: () => {
                            // nothing to do.
                        }
                    }
                ], e.pageX + 2, e.pageY + 2);
                e.stopPropagation();
            }
        })

        let $columns = jQuery('<div class="jo_columnlist"></div>')

        for (let column of table.columns) {
            let image = column.isPrimaryKey ? "img_key" : "img_column";

            let referencesHtml = "";
            if (column.references != null) {
                referencesHtml = `<div class="img_foreign_key" style="margin-left: 5px"></div><div class="jo_references">${column.references.table.identifier}.${column.references.identifier}</div>`
            }

            let type = column.type == null ? "" : column.type.toString();

            let notNull: string = column.notNull ? '<div class="jo_dbnotnull">not null</div>' : "";
            let defaultValue: string = column.defaultValue ? `<div class="jo_dbdefault">default ${column.defaultValue}</div>` : "";
            let autoincrement: string = column.isAutoIncrement ? `<div class="jo_dbautoincrement">autoincrement</div>` : "";

            let $column = jQuery(`
            <div class="jo_column">
                <div class="${image}"></div>
                <div>${column.identifier}</div>
                <div class="jo_dbtype">${type}</div>
                ${autoincrement}
                ${referencesHtml}
                ${notNull}
                ${defaultValue}
            </div>
            `);
            $columns.append($column);
        }

        $table.append($columns);

        let $treeSwitch = $table.find('.jo_treeswitch');
        let that = this;
        $treeSwitch.on('pointerup', (e) => {
            e.stopPropagation();
            let $columnList = $treeSwitch.parents('.jo_table').find('.jo_columnlist');
            let collapsed = $treeSwitch.hasClass('img_tree-collapsed');
            if (collapsed) {
                $treeSwitch.removeClass('img_tree-collapsed');
                $treeSwitch.addClass('img_tree-expanded');
                $columnList.slideDown(300);
                that.collapsedTables.delete(table.identifier);
            } else {
                $treeSwitch.removeClass('img_tree-expanded');
                $treeSwitch.addClass('img_tree-collapsed');
                $columnList.slideUp(300);
                that.collapsedTables.set(table.identifier, true);
            }
        });

        return $table;
    }

    csvExport(table: Table){
        let statement = "select * from " + quoteIdentifier(table.identifier) + ";";
        this.main.getDatabaseTool().executeQuery(statement,
            (results) => {

                CsvExporter.export(this.main, results.pop(), table.identifier + ".csv");

            },
            (error) => { });

    }

    dropTable(table: Table){
        let statement = "drop table " + quoteIdentifier(table.identifier) + ";";
        this.main.getResultsetPresenter().excecuteStatementsFromString(statement);
    }

}