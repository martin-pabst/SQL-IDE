import type { MainBase } from "../MainBase.js";

/**
 * Settings of the group "Table view" (see SettingsMetadata.ts)
 */

/** Text shown in cells with value null */
export function getNullText(main: MainBase): string {
    return main.getSettings().getValue("tableView.nullValues") == "empty" ? "" : "null";
}

export function isTableEditorAvailable(main: MainBase): boolean {
    return main.getSettings().getValue("tableView.editor") !== false;
}

/**
 * Has to be called if one of the settings may have changed.
 */
export function applyTableViewSettings(main: MainBase) {
    let bottomDiv = main.getBottomDiv();
    bottomDiv?.tableEditor?.updateAvailability();
    main.getDatabaseExplorer()?.updateEditButtons();

    // tables which are already shown (result tab and table editor)
    let nullText = getNullText(main);
    bottomDiv?.$bottomDiv[0].querySelectorAll('td.jo_dataTable-null').forEach(td => td.textContent = nullText);
}
