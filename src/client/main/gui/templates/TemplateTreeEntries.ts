import type { EditableTemplate } from "../../../communication/Data.js";
import type { Workspace } from "../../../workspace/Workspace.js";
import { TemplateMessages } from "../language/TemplateMessages.js";

/** Folder or database in one of the treeviews of EditTemplatesDialog */
export type TemplateTreeEntry = {
    key: string,
    /** a parent precedes its children in the list */
    parentKey?: string,
    isFolder: boolean,
    caption: string,
    tooltip?: string,

    /** position among the siblings, see compareEntries */
    order: number,
    isLast?: boolean,

    /** missing for folders */
    template?: EditableTemplate,
    /** own workspace which uses the database, missing for templates of others and in the folder "Ohne Workspace" */
    workspaceId?: number,
    workspaceName?: string
};

const KEY_WITHOUT_WORKSPACE = "withoutWorkspace";
const KEY_WITHOUT_OWNER = "withoutOwner";

export function compareEntries(a: TemplateTreeEntry, b: TemplateTreeEntry): number {
    if (!a.isLast != !b.isLast) return a.isLast ? 1 : -1;
    if (a.order != b.order) return a.order - b.order;
    return a.caption > b.caption ? 1 : a.caption < b.caption ? -1 : 0;
}

/**
 * The user's workspaces (inside their folders) which use one of the given own databases. A database without own
 * workspace is put into the folder "Ohne Workspace". Folders without databases are left out.
 * @param userDefinedOrder same order as in the treeview of the main window, otherwise sorted by name
 */
export function buildOwnEntries(templates: EditableTemplate[], ownWorkspaces: Workspace[], userDefinedOrder: boolean): TemplateTreeEntry[] {
    let folders: Map<number, Workspace> = new Map();
    for (let w of ownWorkspaces) if (w.isFolder) folders.set(w.id, w);

    let entries: Map<string, TemplateTreeEntry> = new Map();
    // like in the main window, workspaces with the same sorting_order keep the order of the list
    let sorted = userDefinedOrder ? [...ownWorkspaces].sort((a, b) => (a.sorting_order ?? 0) - (b.sorting_order ?? 0)) : [];
    let ranks = new Map(sorted.map((w, index) => [w, index]));
    let orderOf = (w: Workspace) => ranks.get(w) ?? 0;

    /** adds the folder and its ancestors, returns its key. pathBelow: protects against cyclic data */
    let addFolder = (id: number | null, pathBelow: number[] = []): string | undefined => {
        let folder = folders.get(id);
        if (!folder || pathBelow.includes(id)) return undefined;
        let key = "w" + id;
        if (!entries.has(key)) {
            let parentKey = addFolder(folder.parent_folder_id, [...pathBelow, id]);
            entries.set(key, { key, parentKey, isFolder: true, caption: folder.name, order: orderOf(folder) });
        }
        return key;
    };

    for (let template of templates) {
        // databaseId of a workspace which has just been created is unknown until its database is fetched
        let workspaces = ownWorkspaces.filter(w => !w.isFolder && (w.databaseId == template.id || w.id == template.workspace_id));

        for (let w of workspaces) {
            let key = "w" + w.id;
            entries.set(key, {
                key, parentKey: addFolder(w.parent_folder_id), isFolder: false, order: orderOf(w), template,
                caption: w.name == template.name ? w.name : `${w.name} (${template.name})`,
                workspaceId: w.id, workspaceName: w.name
            });
        }

        if (workspaces.length > 0) continue;

        if (template.workspace_id != null) {
            // workspace has been created meanwhile, e.g. in another browser tab
            let key = "w" + template.workspace_id;
            entries.set(key, {
                key, isFolder: false, order: 0, template,
                caption: template.workspace_name == template.name ? template.name : `${template.workspace_name} (${template.name})`,
                workspaceId: template.workspace_id, workspaceName: template.workspace_name
            });
            continue;
        }

        if (!entries.has(KEY_WITHOUT_WORKSPACE)) {
            entries.set(KEY_WITHOUT_WORKSPACE, {
                key: KEY_WITHOUT_WORKSPACE, isFolder: true, isLast: true, order: 0,
                caption: TemplateMessages.withoutWorkspace(), tooltip: TemplateMessages.withoutWorkspaceTooltip()
            });
        }
        let key = "d" + template.id;
        entries.set(key, { key, parentKey: KEY_WITHOUT_WORKSPACE, isFolder: false, caption: template.name, order: 0, template });
    }

    return [...entries.values()];
}

/**
 * One folder per owner with her/his databases, databases of deleted users are put into the folder "Ohne Eigentümer".
 */
export function buildSchoolEntries(templates: EditableTemplate[]): TemplateTreeEntry[] {
    let entries: Map<string, TemplateTreeEntry> = new Map();

    for (let template of templates) {
        let hasOwner = !!template.owner_username;
        let parentKey = hasOwner ? "u" + template.owner_id : KEY_WITHOUT_OWNER;
        if (!entries.has(parentKey)) {
            entries.set(parentKey, {
                key: parentKey, isFolder: true, isLast: !hasOwner, order: 0,
                caption: hasOwner ? template.owner_username : TemplateMessages.withoutOwner(),
                tooltip: hasOwner ? template.owner_name : undefined
            });
        }
        let key = "d" + template.id;
        entries.set(key, { key, parentKey, isFolder: false, caption: template.name, order: 0, template });
    }

    return [...entries.values()];
}
