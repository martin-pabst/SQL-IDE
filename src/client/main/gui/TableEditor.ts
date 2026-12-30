import { TokenType } from "../../compiler/lexer/Token.js";
import { Column, Table } from "../../compiler/parser/SQLTable.js";
import { QueryResult } from "../../sqljs-worker/DatabaseTools.js";
import { Workspace } from "../../workspace/Workspace.js";
import { DOM } from "../../../tools/DOM.js";
import { IconButtonComponent } from "../../../tools/components/IconButtonComponent.js";
import { Tab, TabManager } from "../../../tools/TabManager.js";
import { MainBase } from "../MainBase.js";
import { getNullText, isTableEditorAvailable } from "./TableViewSettings.js";
import { TableEditorMessages } from "./language/TableEditorMessages.js";
import { HelperMessages } from "./language/HelperMessages.js";
import { Helper } from "./Helper.js";
import jQuery from "jquery";
import { quoteIdentifier } from "../../compiler/parser/SQLQuoting.js";
import { ConversionResult, getSelectableTexts, isBlob, textToValue, valueToLiteral, valueToText } from "./TableEditorValues.js";
import '/assets/css/datatable.css';
import '/assets/css/tableeditor.css';

type EditorElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

type Cell = {
    td: HTMLTableCellElement;
    editor?: EditorElement;     // only if the cell is being edited
    initialText?: string;       // text of editor when it was opened
    failedText?: string;        // last text of editor which couldn't be saved
    pendingText?: string;       // new text while it is being written to the database
}

type Row = {
    // The table the row belongs to. this.table may already be another one if a statement is still being executed.
    table: Table;
    rowidName: string;
    key: any;                   // rowid; if the table has none: values of the primary key as JSON
    values: any[];              // values in the database
    cells: Cell[];
    tr: HTMLTableRowElement;
    deleted: boolean;
}

type Job = {
    type: TokenType;
    getSQL: () => string | null;   // called right before execution, as preceding jobs may change the row's primary key
    onSuccess: () => void;
    onError: (message: string) => void;
}

/**
 * Tab "Edit tables": lets the user insert, change and delete records without writing SQL.
 *
 * Every change is executed as SQL statement by ResultsetPresenter.executeGeneratedStatement. The statements are
 * executed strictly one after another (see jobs). Whenever the database changes (own changes, statements in the code
 * editor, other users, rollback, other workspace), DatabaseExplorer calls onDatabaseChanged and the table is updated.
 */
export class TableEditor {

    static PageSize: number = 1000;

    tab: Tab;

    private tableSelect: HTMLSelectElement;
    private rollbackButton: HTMLDivElement;
    private paginationDiv: HTMLDivElement;
    private paginationText: HTMLSpanElement;
    private messageDiv: HTMLDivElement;
    private scrollDiv: HTMLDivElement;

    private tbody: HTMLTableSectionElement;
    private insertEditors: EditorElement[] = [];
    private insertPending: boolean = false;

    private tables: Table[] = [];
    private table: Table = null;
    private tableSignature: string;
    private rowidName: string;          // null if the table has no rowid

    private rows: Row[] = [];
    private rowOfTr: WeakMap<HTMLTableRowElement, Row> = new WeakMap();

    private offset: number = 0;
    private recordCount: number = 0;

    private workspace: Workspace;
    private worker: Worker;             // worker of the database shown in this tab

    private jobs: Job[] = [];
    private jobIsRunning: boolean = false;

    private loadId: number = 0;
    private reloadNeeded: boolean = false;
    private keyToReveal: any = null;
    private afterLoad: () => void = null;
    private ignoreBlur: boolean = false;

    constructor(private main: MainBase, tabManager: TabManager) {
        this.tab = new Tab('TableEditor', TableEditorMessages.EditTables(), ["jo_editorFontSize", "jo_tableEditorTab"]);
        tabManager.addTab(this.tab);
        this.tab.onShow = () => {
            if (this.reloadNeeded) this.loadRows();
        };
        this.buildGUI();
        this.updateAvailability();
    }

    /**
     * Teachers can switch off the table editor (setting tableView.editor).
     */
    updateAvailability() {
        let isAvailable = isTableEditorAvailable(this.main);
        if (!isAvailable) this.selectTable("");
        this.tab.setVisible(isAvailable);
    }

    private buildGUI() {
        let div = DOM.makeDiv(this.tab.bodyDiv, 'jo_tableEditor');

        // Don't trigger shortcuts of the code editor
        div.addEventListener('keydown', (ev) => ev.stopPropagation());

        let toolbar = DOM.makeDiv(div, 'jo_tableEditor-toolbar');
        let label = DOM.makeElement(toolbar, 'label');
        label.textContent = TableEditorMessages.Table() + " ";
        this.tableSelect = DOM.makeElement(label, 'select') as HTMLSelectElement;
        this.tableSelect.onchange = () => this.selectTable(this.tableSelect.value);

        // toolbar has a gap of 8px, so a margin of 7px gives 15px between the selection and the button
        this.rollbackButton = DOM.makeDiv(toolbar, 'jo_tableEditor-rollbackButton', 'jo_button');
        this.rollbackButton.title = TableEditorMessages.NothingToRollback();     // inactive until updateRollbackButton
        DOM.makeSpan(this.rollbackButton, 'img_undo', 'jo_inline-image');
        this.rollbackButton.append(" " + TableEditorMessages.RollbackButton());
        this.rollbackButton.addEventListener('click', () => {
            if (this.rollbackButton.classList.contains('jo_active')) this.showRollbackHelper();
        });

        this.paginationDiv = DOM.makeDiv(toolbar, 'jo_tableEditor-pagination');
        new IconButtonComponent(this.paginationDiv, "img_arrow-left",
            () => this.showPage(this.offset - TableEditor.PageSize), TableEditorMessages.PreviousPage(), false, "append");
        this.paginationText = DOM.makeSpan(this.paginationDiv);
        new IconButtonComponent(this.paginationDiv, "img_arrow-right",
            () => this.showPage(this.offset + TableEditor.PageSize), TableEditorMessages.NextPage(), false, "append");
        this.paginationDiv.style.display = 'none';

        this.messageDiv = DOM.makeDiv(div, 'jo_tableEditor-message');
        this.scrollDiv = DOM.makeDiv(div, 'jo_tableEditor-scroll', 'jo_scrollable');

        this.renderTableSelect();
    }

    /**
     * Opens the tab and shows the given table.
     */
    showTable(identifier: string) {
        this.selectTable(identifier);
        this.tab.show();
    }

    /**
     * The rollback button is always shown, but inactive if tab Write History has nothing to roll back.
     * Called by HistoryViewer whenever its entries change.
     */
    updateRollbackButton() {
        let canRollback = this.main.getHistoryViewer().canRollback();
        this.rollbackButton.classList.toggle('jo_active', canRollback);
        this.rollbackButton.title = canRollback ? "" : TableEditorMessages.NothingToRollback();
    }

    /**
     * Shows tab Write History and a bubble above its heading that points out that rollback is possible there.
     */
    private showRollbackHelper() {
        let historyTab = this.main.getHistoryViewer().tab;
        historyTab.show();
        Helper.openHelper(HelperMessages.rollbackInHistory(), jQuery(historyTab.headingDiv), "bottom");
    }

    /**
     * Has to be called after every change of the database's structure or data.
     */
    onDatabaseChanged() {
        let databaseTool = this.main.getDatabaseTool();
        this.worker = databaseTool.worker;

        let workspace = this.main.getCurrentWorkspace();
        // The embedded version creates a new Workspace object on code reset, but there's only one database.
        if (workspace != this.workspace && !this.main.isEmbedded()) {
            this.selectTable("");
            if (this.jobs.length > 0) this.showMessage(TableEditorMessages.DatabaseReplaced());
            this.jobs = [];
        }
        this.workspace = workspace;

        this.tables = Table.fromTableStructureList(databaseTool.databaseStructure?.tables)
            .filter(t => t.type == "table" && !t.identifier.startsWith("sqlite_"));

        if (this.table) {
            let table = this.tables.find(t => t.identifier == this.table.identifier);
            if (!table) {
                this.selectTable("");
            } else {
                let hasSameStructure = this.getSignature(table) == this.tableSignature;
                this.table = table;
                if (!hasSameStructure) this.buildTable();
                this.requestLoad();
            }
        }

        this.renderTableSelect();
        this.executeNextJob();
    }

    private renderTableSelect() {
        this.tableSelect.replaceChildren(
            new Option(TableEditorMessages.NoSelection(), ""),
            ...this.tables.map(t => new Option(t.identifier, t.identifier)));
        this.tableSelect.value = this.table?.identifier ?? "";
    }

    private selectTable(identifier: string) {
        let table = this.tables.find(t => t.identifier == identifier) ?? null;
        if (table && table == this.table) return;

        this.table = table;
        this.tableSelect.value = table?.identifier ?? "";
        this.offset = 0;
        this.keyToReveal = null;
        this.afterLoad = null;
        this.buildTable();
        if (table) this.requestLoad();
    }

    private isReadOnly(): boolean {
        return this.main.getCurrentWorkspace()?.permissions == 0;
    }

    private getSignature(table: Table): string {
        // completeSQL doesn't change if a referenced table is dropped, but this doesn't matter here
        let sql = this.main.getDatabaseTool().databaseStructure.tables.find(t => t.name == table.identifier)?.completeSQL;
        return JSON.stringify([sql, table.columns.map(c => c.identifier), this.isReadOnly()]);
    }

    /**
     * Builds the head of the table and an empty body.
     */
    private buildTable() {
        this.loadId++;  // ignore results of pending queries
        this.rows = [];
        this.insertEditors = [];
        this.insertPending = false;
        this.recordCount = 0;
        this.ignoreBlur = true;     // removing an element which has the focus triggers a blur event
        this.scrollDiv.replaceChildren();
        this.ignoreBlur = false;
        this.renderPagination();
        this.showMessage("");

        let table = this.table;
        if (!table) return;

        this.tableSignature = this.getSignature(table);

        let completeSQL = this.main.getDatabaseTool().databaseStructure.tables.find(t => t.name == table.identifier).completeSQL;
        let hasRowid = !/\)[^)]*\bwithout\s+rowid\b[^)]*$/i.test(completeSQL);
        let identifiers = table.columns.map(c => c.identifier.toLowerCase());
        this.rowidName = hasRowid ? ["rowid", "_rowid_", "oid"].find(name => identifiers.indexOf(name) < 0) ?? null : null;

        let readOnly = this.isReadOnly();
        let tableElement = DOM.makeElement(this.scrollDiv, 'table', 'jo_dataTable');
        tableElement.classList.toggle('jo_tableEditor-readonly', readOnly);
        let thead = DOM.makeElement(tableElement, 'thead');

        let headingRow = DOM.makeElement(thead, 'tr', 'jo_dataTable-headings');
        DOM.makeElement(headingRow, 'th', 'jo_tableEditor-buttonCell');
        for (let column of table.columns) {
            let th = DOM.makeElement(headingRow, 'th');
            th.textContent = column.identifier;
            th.title = column.type.toString();
        }

        if (readOnly) {
            this.showMessage(TableEditorMessages.ReadOnly(), false);
        } else {
            this.buildInsertRow(thead);
        }

        this.tbody = DOM.makeElement(tableElement, 'tbody') as HTMLTableSectionElement;
        this.tbody.addEventListener('click', (ev) => {
            let td = (ev.target as HTMLElement).closest('td');
            let row = this.rowOfTr.get(td?.parentElement as HTMLTableRowElement);
            if (row && td.cellIndex > 0) this.openCell(row, td.cellIndex - 1);
        });
    }

    // ------------------------------------------------------------------------------------------------
    // Load and render records
    // ------------------------------------------------------------------------------------------------

    private requestLoad() {
        if (this.tab.isActive()) {
            this.loadRows();
        } else {
            this.reloadNeeded = true;
        }
    }

    private showPage(offset: number, afterLoad?: () => void) {
        if (offset < 0 || offset >= this.recordCount) return;
        this.offset = offset;
        this.afterLoad = () => {
            this.scrollDiv.scrollTop = 0;
            afterLoad?.();
        }
        this.loadRows();
    }

    private loadRows() {
        this.reloadNeeded = false;
        let table = this.table;
        if (!table) return;

        let loadId = ++this.loadId;

        let tableIdentifier = quoteIdentifier(table.identifier);
        let columns = table.columns.map(c => quoteIdentifier(c.identifier));
        let orderBy = this.rowidName ? [this.rowidName] : columns.filter((_c, i) => table.columns[i].isPrimaryKey);
        if (this.rowidName) columns.unshift(this.rowidName);

        let sql = `select count(*) from ${tableIdentifier};\n` +
            `select ${columns.join(", ")} from ${tableIdentifier}` +
            (orderBy.length > 0 ? ` order by ${orderBy.join(", ")}` : "") +
            ` limit ${TableEditor.PageSize} offset ${this.offset};`;

        this.main.getDatabaseTool().executeQuery(sql, (results: QueryResult[]) => {
            if (loadId != this.loadId) return;

            this.recordCount = results[0].values[0][0];
            if (this.offset > 0 && this.offset >= this.recordCount) {
                // the last page has vanished
                this.offset = Math.floor(Math.max(this.recordCount - 1, 0) / TableEditor.PageSize) * TableEditor.PageSize;
                this.loadRows();
                return;
            }

            this.renderRows(results[1]?.values ?? []);
            this.renderPagination();
            this.revealInsertedRow();

            let afterLoad = this.afterLoad;
            this.afterLoad = null;
            afterLoad?.();
        }, (error) => {
            if (loadId == this.loadId) this.showMessage(error);
        });
    }

    private renderPagination() {
        this.paginationDiv.style.display = this.recordCount > TableEditor.PageSize ? '' : 'none';
        let to = Math.min(this.offset + TableEditor.PageSize, this.recordCount);
        this.paginationText.textContent = `${this.offset + 1}-${to}/${this.recordCount}`;
    }

    /**
     * Updates the table body. Elements of records which are already shown are reused, so that cells which are being
     * edited stay as they are.
     */
    private renderRows(records: any[][]) {
        let oldRows: Map<any, Row> = new Map();
        this.rows.forEach(row => oldRows.set(row.key, row));

        let focusedElement = document.activeElement as HTMLElement;
        let focusIsInside = this.tbody.contains(focusedElement);
        this.ignoreBlur = true;     // moving an element in the DOM removes its focus

        this.rows = records.map(record => {
            let values = this.rowidName ? record.slice(1) : record;
            let key = this.rowidName ? record[0] : this.getPrimaryKeyAsJSON(this.table, values);

            let row = oldRows.get(key);
            if (row) {
                oldRows.delete(key);
                row.values.forEach((oldValue, i) => {
                    row.values[i] = values[i];
                    if (oldValue !== values[i]) this.renderCell(row, i);
                });
            } else {
                row = this.makeRow(key, values);
            }
            return row;
        })

        oldRows.forEach(row => row.tr.remove());

        this.rows.forEach((row, i) => {
            let trAtPosition = this.tbody.children[i];
            if (trAtPosition != row.tr) this.tbody.insertBefore(row.tr, trAtPosition ?? null);
        })

        if (focusIsInside && document.activeElement != focusedElement && this.tbody.contains(focusedElement)) {
            focusedElement.focus();
        }
        this.ignoreBlur = false;
    }

    private getPrimaryKeyAsJSON(table: Table, values: any[]): string {
        return JSON.stringify(values.filter((_v, i) => table.columns[i].isPrimaryKey));
    }

    private makeRow(key: any, values: any[]): Row {
        let tr = document.createElement('tr');
        let row: Row = { table: this.table, rowidName: this.rowidName, key: key, values: values, cells: [], tr: tr, deleted: false };
        this.rowOfTr.set(tr, row);

        let buttonCell = DOM.makeElement(tr, 'td', 'jo_tableEditor-buttonCell');
        if (!this.isReadOnly()) {
            new IconButtonComponent(buttonCell, "img_delete", (ev: PointerEvent) => {
                if (ev.button == 0) this.deleteRow(row);
            }, TableEditorMessages.DeleteRow());
        }

        values.forEach((_value, i) => {
            row.cells.push({ td: DOM.makeElement(tr, 'td') as HTMLTableCellElement });
            this.renderCell(row, i);
        })

        return row;
    }

    private renderCell(row: Row, columnIndex: number) {
        let cell = row.cells[columnIndex];
        if (cell.editor) return;

        let value = row.values[columnIndex];
        let isPending = cell.pendingText != null;
        let text = isPending ? cell.pendingText : valueToText(value, row.table.columns[columnIndex].type);
        let isNull = isPending ? text == "" : value == null;

        cell.td.textContent = isNull ? getNullText(this.main) : text;
        cell.td.classList.toggle('jo_dataTable-null', isNull);
        cell.td.classList.toggle('jo_tableEditor-pending', isPending);
        cell.td.classList.toggle('jo_tableEditor-blob', isBlob(value));
        cell.td.classList.remove('jo_tableEditor-editing');
    }

    // ------------------------------------------------------------------------------------------------
    // Edit cells
    // ------------------------------------------------------------------------------------------------

    /**
     * @param emptyText caption of the option for null (only for columns with selectable values)
     */
    private makeEditorElement(column: Column, text: string, withEmptyOption: boolean, emptyText: string): EditorElement {
        let selectableTexts = getSelectableTexts(column);
        if (selectableTexts) {
            let select = document.createElement('select');
            if (withEmptyOption) select.add(new Option(emptyText, ""));
            // the database may contain values which are not allowed any more
            if (text != "" && selectableTexts.indexOf(text) < 0) select.add(new Option(text, text));
            selectableTexts.forEach(t => select.add(new Option(t, t)));
            select.value = text;
            return select;
        }

        // input elements can't hold line breaks
        let element = document.createElement(/[\r\n]/.test(text) ? 'textarea' : 'input');
        element.value = text;
        element.spellcheck = false;
        element.autocomplete = "off";
        return element;
    }

    private isEditable(row: Row, columnIndex: number): boolean {
        return !row.deleted && !isBlob(row.values[columnIndex]) && row.cells[columnIndex].pendingText == null;
    }

    private openCell(row: Row, columnIndex: number) {
        if (this.isReadOnly() || !this.isEditable(row, columnIndex)) return;

        let cell = row.cells[columnIndex];
        if (cell.editor) {
            // Don't steal the focus from the element itself, e.g. if the user clicks into it to move the cursor.
            if (document.activeElement != cell.editor) this.focusEditor(cell.editor);
            return;
        }

        let column = row.table.columns[columnIndex];
        let value = row.values[columnIndex];
        let editor = this.makeEditorElement(column, valueToText(value, column.type), !column.notNull || value == null, "null");

        cell.editor = editor;
        cell.initialText = editor.value;
        cell.failedText = null;

        cell.td.classList.remove('jo_dataTable-null');
        cell.td.classList.add('jo_tableEditor-editing');
        cell.td.replaceChildren(editor);

        editor.addEventListener('blur', () => {
            if (!this.ignoreBlur && cell.editor == editor) this.saveCell(row, columnIndex, true);
        });

        editor.addEventListener('keydown', (ev: KeyboardEvent) => {
            if (ev.isComposing) return;
            switch (ev.key) {
                case "Enter":
                    if (ev.shiftKey && editor instanceof HTMLTextAreaElement) return;    // line break
                    ev.preventDefault();
                    if (this.saveCell(row, columnIndex, false)) this.openNeighbour(row, columnIndex, 1);
                    break;
                case "Tab":
                    ev.preventDefault();
                    if (this.saveCell(row, columnIndex, false)) this.openNeighbour(row, columnIndex, ev.shiftKey ? -1 : 1);
                    break;
                case "Escape":
                    ev.preventDefault();
                    this.closeCell(row, columnIndex);
                    break;
            }
        });

        this.focusEditor(editor);
    }

    private focusEditor(editor: EditorElement) {
        editor.focus();
        if (!(editor instanceof HTMLSelectElement)) editor.select();
    }

    /**
     * Turns the input element into a normal cell again without saving its content.
     */
    private closeCell(row: Row, columnIndex: number) {
        let cell = row.cells[columnIndex];
        cell.editor = null;     // before the element is removed from the DOM, as this triggers a blur event
        this.renderCell(row, columnIndex);
        this.clearMessageIfNoInvalidInput();
    }

    /**
     * Closes the cell and writes its content to the database if it was changed.
     * @returns false if the content is not valid. In this case the cell stays open.
     */
    private saveCell(row: Row, columnIndex: number, triggeredByBlur: boolean): boolean {
        let cell = row.cells[columnIndex];
        let table = row.table;
        let column = table.columns[columnIndex];
        let text = cell.editor.value;

        if (text === cell.initialText) {
            this.closeCell(row, columnIndex);
            return true;
        }

        // The user already knows that this text is not valid
        if (triggeredByBlur && text === cell.failedText) return false;

        let newValue = textToValue(text, column);
        if (newValue.error) {
            this.markAsInvalid(cell, newValue.error, column);
            return false;
        }

        if (newValue.value === row.values[columnIndex]) {
            this.closeCell(row, columnIndex);
            return true;
        }

        cell.pendingText = valueToText(newValue.value, column.type);
        this.closeCell(row, columnIndex);

        this.addJob({
            type: TokenType.keywordUpdate,
            getSQL: () => row.deleted ? null : `update ${quoteIdentifier(table.identifier)} set ` +
                `${quoteIdentifier(column.identifier)} = ${newValue.literal} where ${this.getWhereCondition(row)};`,
            onSuccess: () => {
                cell.pendingText = null;
                row.values[columnIndex] = newValue.value;
                this.updateKey(row, columnIndex);
                this.renderCell(row, columnIndex);
                this.clearMessageIfNoInvalidInput();
            },
            onError: (message) => {
                cell.pendingText = null;
                this.renderCell(row, columnIndex);
                if (row.tr.isConnected) this.reopenCell(row, columnIndex, text, !triggeredByBlur);
                this.markAsInvalid(cell, message, column);
            }
        });

        return true;
    }

    /**
     * Shows the input element again after the database has rejected its content.
     */
    private reopenCell(row: Row, columnIndex: number, text: string, takeFocus: boolean) {
        let focusedElement = document.activeElement as HTMLElement;
        let focusedCell = this.rows.flatMap(r => r.cells).find(c => c.editor && c.editor == focusedElement);

        // Don't interrupt users who are already typing the next value
        if (focusedCell && focusedCell.editor.value != focusedCell.initialText) takeFocus = false;

        this.ignoreBlur = !takeFocus;
        this.openCell(row, columnIndex);
        let editor = row.cells[columnIndex].editor;
        if (editor) {
            editor.value = text;
            if (takeFocus) {
                this.focusEditor(editor);
            } else if (focusedElement && focusedElement != document.body) {
                focusedElement.focus();
            } else {
                editor.blur();
            }
        }
        this.ignoreBlur = false;
    }

    private openNeighbour(row: Row, columnIndex: number, step: 1 | -1) {
        let columnCount = this.table.columns.length;
        let rowIndex = this.rows.indexOf(row);
        if (rowIndex < 0) return;

        let position = rowIndex * columnCount + columnIndex + step;
        for (; position >= 0 && position < this.rows.length * columnCount; position += step) {
            let neighbour = this.rows[Math.floor(position / columnCount)];
            if (this.isEditable(neighbour, position % columnCount)) {
                this.openCell(neighbour, position % columnCount);
                return;
            }
        }

        if (step == 1) {
            this.showPage(this.offset + TableEditor.PageSize, () => {
                if (this.rows.length > 0) this.openCell(this.rows[0], 0);
            });
        }
    }

    private getWhereCondition(row: Row): string {
        let table = row.table;
        let primaryKeyIndices = table.columns.map((_c, i) => i).filter(i => table.columns[i].isPrimaryKey);

        // SQLite allows null inside of primary keys
        if (primaryKeyIndices.length > 0 && primaryKeyIndices.every(i => row.values[i] != null)) {
            return primaryKeyIndices
                .map(i => `${quoteIdentifier(table.columns[i].identifier)} = ${valueToLiteral(row.values[i])}`)
                .join(" and ");
        }

        return `${row.rowidName ?? "rowid"} = ${row.key}`;
    }

    /**
     * Called after a value has changed. If the row's key depends on it then the key has to be updated, otherwise
     * renderRows wouldn't recognize the row.
     */
    private updateKey(row: Row, columnIndex: number) {
        if (!row.rowidName) {
            row.key = this.getPrimaryKeyAsJSON(row.table, row.values);
        } else if (this.isAliasOfRowid(row.table, row.table.columns[columnIndex]) && row.values[columnIndex] != null) {
            row.key = row.values[columnIndex];
        }
    }

    /**
     * see https://www.sqlite.org/lang_createtable.html#rowid
     */
    private isAliasOfRowid(table: Table, column: Column): boolean {
        return column.isPrimaryKey && table.columns.filter(c => c.isPrimaryKey).length == 1 &&
            column.fromColumnStructure.completeTypeSQL.toLowerCase() == "integer";
    }

    // ------------------------------------------------------------------------------------------------
    // Insert and delete records
    // ------------------------------------------------------------------------------------------------

    private buildInsertRow(thead: HTMLElement) {
        let tr = DOM.makeElement(thead, 'tr', 'jo_tableEditor-insertRow');
        let buttonCell = DOM.makeElement(tr, 'th', 'jo_tableEditor-buttonCell');
        new IconButtonComponent(buttonCell, "img_add", (ev: PointerEvent) => {
            if (ev.button == 0) this.insertRow();
        }, TableEditorMessages.InsertRow());

        this.insertEditors = this.table.columns.map((column, i) => {
            let placeholder = this.getPlaceholder(column);
            let editor = this.makeEditorElement(column, "", true, placeholder);
            if (editor instanceof HTMLInputElement) editor.placeholder = placeholder;
            DOM.makeElement(tr, 'th').appendChild(editor);

            editor.addEventListener('input', () => {
                editor.classList.remove('jo_tableEditor-invalid');
                editor.title = "";
                this.clearMessageIfNoInvalidInput();
            });

            editor.addEventListener('keydown', (ev: KeyboardEvent) => {
                if (ev.key != "Enter" || ev.isComposing) return;
                ev.preventDefault();
                if (i + 1 < this.insertEditors.length) {
                    this.focusEditor(this.insertEditors[i + 1]);
                } else {
                    this.insertRow();
                }
            });

            return editor;
        });
    }

    /**
     * Tells the user what happens if the input field stays empty.
     */
    private getPlaceholder(column: Column): string {
        if (column.isAutoIncrement || this.isAliasOfRowid(this.table, column)) return "auto";
        if (column.defaultValue != null && column.defaultValue.toLowerCase() != "null") return "default " + column.defaultValue;
        return getSelectableTexts(column) ? column.type.getBaseTypeName() : column.type.toString();
    }

    private insertRow() {
        if (this.insertPending || this.isReadOnly()) return;

        let table = this.table;
        let editors = this.insertEditors;

        let columns: Column[] = [];
        let literals: string[] = [];
        let firstInvalidEditor: EditorElement = null;

        if (editors.every(e => e.value == "")) {
            this.showMessage(TableEditorMessages.EnterAtLeastOneValue());
            this.focusEditor(editors[0]);
            return;
        }

        editors.forEach((editor, i) => {
            let column = table.columns[i];
            editor.classList.remove('jo_tableEditor-invalid');
            editor.title = "";

            // Omit empty values, so that the database uses default values and autoincrement.
            let mayBeOmitted = !column.notNull || column.defaultValue != null || this.isAliasOfRowid(table, column);
            if (editor.value == "" && mayBeOmitted) return;

            let newValue: ConversionResult = textToValue(editor.value, column);
            if (newValue.error) {
                editor.classList.add('jo_tableEditor-invalid');
                editor.title = newValue.error;
                if (!firstInvalidEditor) {
                    firstInvalidEditor = editor;
                    this.showMessage(column.identifier + ": " + newValue.error);
                }
            } else {
                columns.push(column);
                literals.push(newValue.literal);
            }
        });

        if (firstInvalidEditor) {
            this.focusEditor(firstInvalidEditor);
            return;
        }

        let sql = `insert into ${quoteIdentifier(table.identifier)}` +
            `(${columns.map(c => quoteIdentifier(c.identifier)).join(", ")}) values (${literals.join(", ")});`;

        this.insertPending = true;
        editors.forEach(e => e.disabled = true);

        let finish = () => {
            if (editors != this.insertEditors) return false;     // meanwhile another table was selected
            this.insertPending = false;
            editors.forEach(e => e.disabled = false);
            return true;
        }

        // Disabled elements lose the focus. Don't take it away if the user has clicked somewhere else in the meantime.
        let focusFirstEditor = () => {
            let focusedElement = document.activeElement;
            if (!focusedElement || focusedElement == document.body || !focusedElement.isConnected
                || editors.indexOf(focusedElement as EditorElement) >= 0) this.focusEditor(editors[0]);
        }

        this.addJob({
            type: TokenType.keywordInsert,
            getSQL: () => sql,
            onSuccess: () => {
                if (!finish()) return;
                editors.forEach(e => e.value = "");
                this.clearMessageIfNoInvalidInput();
                focusFirstEditor();
                this.showPageOfInsertedRow();
            },
            onError: (message) => {
                if (finish()) focusFirstEditor();
                this.showMessage(message);
            }
        });
    }

    private showPageOfInsertedRow() {
        if (!this.rowidName) return;
        let table = this.table;
        let sql = `select last_insert_rowid(), count(*) from ${quoteIdentifier(table.identifier)} where ${this.rowidName} <= last_insert_rowid();`;
        this.main.getDatabaseTool().executeQuery(sql, (results) => {
            if (this.table?.identifier != table.identifier) return;
            let [rowid, position] = results[0].values[0];
            this.keyToReveal = rowid;
            this.offset = Math.floor(Math.max(position - 1, 0) / TableEditor.PageSize) * TableEditor.PageSize;
            this.requestLoad();
        }, () => { });
    }

    private revealInsertedRow() {
        if (this.keyToReveal == null) return;
        let row = this.rows.find(r => r.key == this.keyToReveal);
        this.keyToReveal = null;
        if (!row) return;
        this.scrollDiv.scrollTop = row.tr.offsetTop - this.scrollDiv.clientHeight / 2;
        row.tr.classList.add('jo_tableEditor-newRow');
        setTimeout(() => row.tr.classList.remove('jo_tableEditor-newRow'), 2000);
    }

    private deleteRow(row: Row) {
        let table = row.table;
        this.addJob({
            type: TokenType.keywordDelete,
            getSQL: () => row.deleted ? null :
                `delete from ${quoteIdentifier(table.identifier)} where ${this.getWhereCondition(row)};`,
            onSuccess: () => {
                row.deleted = true;
                row.tr.remove();
                this.rows = this.rows.filter(r => r != row);
                this.clearMessageIfNoInvalidInput();
            },
            onError: (message) => this.showMessage(message)
        });
    }

    // ------------------------------------------------------------------------------------------------
    // Execute statements
    // ------------------------------------------------------------------------------------------------

    private addJob(job: Job) {
        this.jobs.push(job);
        // not immediately, as WorkerSim calls back synchronously and the caller may still have to move the focus
        queueMicrotask(() => this.executeNextJob());
    }

    private executeNextJob() {
        if (this.jobIsRunning || this.jobs.length == 0) return;

        // The database is just being rebuilt (e.g. after a rollback). onDatabaseChanged will be called afterwards.
        if (this.main.getDatabaseTool().worker != this.worker) return;

        let job = this.jobs.shift();
        let sql = job.getSQL();
        if (sql == null) {
            this.executeNextJob();
            return;
        }

        this.jobIsRunning = true;
        this.main.getResultsetPresenter().executeGeneratedStatement(job.type, sql, (error) => {
            this.jobIsRunning = false;
            if (error) {
                job.onError(this.translateError(error));
            } else {
                job.onSuccess();
            }
            this.executeNextJob();
        });
    }

    // ------------------------------------------------------------------------------------------------
    // Messages
    // ------------------------------------------------------------------------------------------------

    private translateError(error: string): string {
        if (error == TableEditorMessages.DatabaseReplaced() || error == TableEditorMessages.ReadOnly()) return error;

        let match = error.match(/^(FOREIGN KEY|UNIQUE|NOT NULL|CHECK) constraint failed(?:: (.*))?$/s);
        switch (match?.[1]) {
            case "FOREIGN KEY": return TableEditorMessages.ForeignKeyFailed();
            case "UNIQUE": return TableEditorMessages.UniqueFailed(match[2]);
            case "NOT NULL": return TableEditorMessages.NotNullFailed(match[2]);
            case "CHECK": return TableEditorMessages.CheckFailed(match[2]);
            default: return TableEditorMessages.DatabaseError(error);
        }
    }

    private markAsInvalid(cell: Cell, message: string, column: Column) {
        if (cell.editor) {
            cell.failedText = cell.editor.value;
            cell.editor.classList.add('jo_tableEditor-invalid');
            cell.editor.title = message;
        }
        this.showMessage(column.identifier + ": " + message);
    }

    private showMessage(message: string, isError: boolean = true) {
        this.messageDiv.textContent = message;
        this.messageDiv.classList.toggle('jo_tableEditor-error', isError);
    }

    private clearMessageIfNoInvalidInput() {
        if (!this.scrollDiv.querySelector('.jo_tableEditor-invalid')) this.showMessage("");
    }

}
