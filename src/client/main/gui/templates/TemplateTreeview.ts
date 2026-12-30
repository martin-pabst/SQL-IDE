import { Treeview } from "../../../../tools/components/treeview/Treeview.js";
import { TemplateMessages } from "../language/TemplateMessages.js";
import { ProjectExplorerMessages } from "../language/ProjectExplorerMessages.js";
import { compareEntries, type TemplateTreeEntry } from "./TemplateTreeEntries.js";

/** icons for the values 1 to 3 of published_to */
export const PUBLISHED_TO_ICONS: { [publishedTo: number]: string } = {
    1: "img_published-class",
    2: "img_published-school",
    3: "img_published-all-schools"
};

/**
 * Read-only treeview of EditTemplatesDialog
 */
export class TemplateTreeview {

    #treeview: Treeview<TemplateTreeEntry, string>;
    #selected?: TemplateTreeEntry;

    /**
     * @param onSelect called when the user selects another entry
     * @param additionalFilterTexts the filter also looks for these texts
     */
    constructor(parent: HTMLDivElement, onSelect: () => void, additionalFilterTexts: (entry: TemplateTreeEntry) => string[]) {
        this.#treeview = new Treeview<TemplateTreeEntry, string>(parent, {
            captionLine: { enabled: true, text: ProjectExplorerMessages.Databases() },
            keyExtractor: entry => entry.key,
            parentKeyExtractor: entry => entry.parentKey,
            readOnlyExtractor: () => true,
            comparator: compareEntries,
            orderBy: "comparator",
            withSelection: true,
            selectMultiple: false,
            keyboardNavigation: true,
            isDragAndDropSource: false,
            withDeleteButtons: false,
            buttonAddElements: false,
            buttonAddFolders: false,
            buttonCollapseAll: true,
            buttonFilter: true,
            minHeight: 0,
            flexWeight: "1"
        });

        this.#treeview.filterMatchCallback = (filterText, entry) =>
            additionalFilterTexts(entry).some(text => (text ?? "").toLocaleLowerCase().includes(filterText.toLocaleLowerCase()));

        this.#treeview.nodeClickedCallback = entry => {
            if (entry.key == this.#selected?.key) return;
            this.#selected = entry;
            onSelect();
        };
    }

    get selected(): TemplateTreeEntry | undefined {
        return this.#selected;
    }

    setVisible(visible: boolean) {
        this.#treeview.setVisible(visible);
    }

    /**
     * Shows the given entries. Collapsed folders stay collapsed, and the selected entry stays selected if it still exists.
     */
    setEntries(entries: TemplateTreeEntry[]) {
        let treeview = this.#treeview;
        let scrollTop = treeview.innerDiv.scrollTop;
        let collapsedKeys = new Set(treeview.nodes
            .filter(n => !n.isRootNode() && n.isFolder && n.expandCollapseComponent.state == "collapsed").map(n => n.ownKey));

        treeview.unselectAllNodes(true);
        treeview.clear();

        for (let entry of entries) {
            let node = treeview.addNode(entry.isFolder, entry.caption, entry.isFolder ? undefined : "img_database", entry);
            node.setTooltip(entry.tooltip ?? entry.caption);
            let publishedTo = entry.template?.published_to;
            if (publishedTo > 0) {
                node.secondIconClass = PUBLISHED_TO_ICONS[publishedTo];
                node.secondIconTooltip = TemplateMessages.publishedToCaption(publishedTo);
            }
            if (collapsedKeys.has(entry.key)) node.collapse();
        }

        this.#selected = entries.find(e => e.key == this.#selected?.key);
        if (this.#selected) {
            let node = treeview.findNodeByElement(this.#selected);
            node.select(false);
            node.setFocus(true);
        }
        treeview.innerDiv.scrollTop = scrollTop;
    }
}
