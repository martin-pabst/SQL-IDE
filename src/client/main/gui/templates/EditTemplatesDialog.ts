import { Tab, TabManager } from "../../../../tools/TabManager.js";
import { clear, h } from "../../../../tools/HtmlBuilder.js";
import { TemplateUploader } from "../../../../tools/TemplateUploader.js";
import type { EditableTemplate } from "../../../communication/Data.js";
import type { Workspace } from "../../../workspace/Workspace.js";
import type { Main } from "../../Main.js";
import { FullPageView } from "../FullPageView.js";
import { TemplateMessages } from "../language/TemplateMessages.js";
import { TemplateService } from "./TemplateService.js";
import { buildOwnEntries, buildSchoolEntries, type TemplateTreeEntry } from "./TemplateTreeEntries.js";
import { PUBLISHED_TO_ICONS, TemplateTreeview } from "./TemplateTreeview.js";

const PUBLISHED_TO_SCHOOL = 2;

/** content of a tab: treeview, or a hint if there is nothing to show */
type TemplateTab = {
    treeview: TemplateTreeview,
    hintDiv: HTMLDivElement
};

/**
 * "Edit publications" (main menu): on the left a treeview with the user's workspaces whose databases she/he owns
 * (published or not), on the right the properties of the selected database and the update of its uploaded content.
 * School admins have a second tab with the databases which others have published to the whole school, e.g. those of
 * teachers who have left the school.
 */
export class EditTemplatesDialog extends FullPageView {

    #rightDiv: HTMLDivElement;

    #ownTab: TemplateTab;
    #othersTab?: TemplateTab;       // only for school admins
    #activeTab: TemplateTab;

    #templates: EditableTemplate[] = [];
    #onlyPublished: boolean = false;

    constructor(main: Main) {
        super(main, TemplateMessages.title(), "jo_editTemplates");
        this.headingButtons.append(this.button(TemplateMessages.close(), "default", () => this.close()));

        this.#rightDiv = h("div", { class: "jo_fpv_right jo_scrollable" });
        let tabsDiv = h("div", { class: "jo_fpv_left" });

        this.body.prepend(this.#createInfo());
        this.body.append(h("div", { class: "jo_fpv_columns" }, tabsDiv, this.#rightDiv));

        let tabManager = new TabManager(tabsDiv);

        let ownTab = new Tab("own", TemplateMessages.ownPublications(), ["jo_fpv_treeTab"]);
        ownTab.bodyDiv.append(h("div", { class: "jo_fpv_toggleBar" }, this.#createOnlyPublishedButton()));
        // the owner of all these databases is the user, so the filter doesn't look for her/his name
        this.#ownTab = this.#createTabContent(ownTab, entry => [entry.template?.description]);
        ownTab.onShow = () => this.#onTabShown(this.#ownTab);
        tabManager.addTab(ownTab);

        if (main.user.is_admin || main.user.is_schooladmin) {
            let othersTab = new Tab("others", TemplateMessages.schoolPublicationsOfOthers(), ["jo_fpv_treeTab"]);
            this.#othersTab = this.#createTabContent(othersTab,
                entry => [entry.template?.description, entry.template?.owner_name, entry.template?.owner_username]);
            othersTab.onShow = () => this.#onTabShown(this.#othersTab);
            tabManager.addTab(othersTab);
        }

        tabManager.setActive(ownTab);
    }

    protected onOpen() {
        this.run(() => this.#load());
    }

    #createInfo(): HTMLDivElement {
        let legend = h("div", { class: "jo_fpv_legend" });
        for (let publishedTo of [3, 2, 1]) {
            legend.append(h("span", { class: "jo_fpv_legendItem" },
                h("span", { class: PUBLISHED_TO_ICONS[publishedTo] }),
                h("span", { text: TemplateMessages.publishedToCaption(publishedTo) })));
        }
        return h("div", { class: "jo_fpv_info" }, h("div", { text: TemplateMessages.info() }), legend);
    }

    #createTabContent(tab: Tab, additionalFilterTexts: (entry: TemplateTreeEntry) => string[]): TemplateTab {
        let treeview = new TemplateTreeview(tab.bodyDiv, () => {
            this.showMessage("");
            this.#renderRight();
        }, additionalFilterTexts);
        treeview.setVisible(false);
        let hintDiv = h("div", { class: "jo_fpv_hint", text: TemplateMessages.loading() });
        tab.bodyDiv.append(hintDiv);
        return { treeview, hintDiv };
    }

    /** initially not checked */
    #createOnlyPublishedButton(): HTMLButtonElement {
        let button = h("button", { type: "button", class: "jo_fpv_toggleButton", text: TemplateMessages.onlyPublished(), "aria-pressed": "false" });
        button.addEventListener("click", () => {
            this.#onlyPublished = !this.#onlyPublished;
            button.classList.toggle("checked", this.#onlyPublished);
            button.setAttribute("aria-pressed", String(this.#onlyPublished));

            let selectedBefore = this.#selected;
            this.#renderOwnTree();
            // don't discard the user's changes if the same entry is still selected
            if (this.#selected?.key != selectedBefore?.key) this.#renderRight();
        });
        return button;
    }

    #onTabShown(tab: TemplateTab) {
        if (this.#activeTab === tab) return;
        this.#activeTab = tab;
        this.showMessage("");
        this.#renderRight();
    }

    async #load() {
        try {
            this.#templates = await TemplateService.getEditableTemplates();
        } catch (e) {
            // after saving, the old lists stay visible
            this.#ownTab.hintDiv.textContent = "";
            if (this.#othersTab) this.#othersTab.hintDiv.textContent = "";
            throw e;
        }
        this.#renderOwnTree();
        this.#renderOthersTree();
        this.#renderRight();
    }

    #isOwn(template: EditableTemplate): boolean {
        return template.owner_id == this.main.user.id;
    }

    get #selected(): TemplateTreeEntry | undefined {
        return this.#activeTab.treeview.selected;
    }

    /**
     * While a teacher views the workspaces of a student, main.workspaceList contains those of the student.
     */
    #ownWorkspaces(): Workspace[] {
        let main = this.main;
        let userId = main.user.id;
        return ((main.workspacesOwnerId || userId) == userId ? main.workspaceList : main.teacherExplorer?.ownWorkspaces) ?? [];
    }

    // ---------------------------------------------------------------- treeviews

    #renderOwnTree() {
        let own = this.#templates.filter(t => this.#isOwn(t));
        let shown = this.#onlyPublished ? own.filter(t => t.published_to > 0) : own;
        let userDefinedOrder = this.main.settings.getValue("explorer.workspaceOrder") == "user-defined";
        this.#showEntries(this.#ownTab, buildOwnEntries(shown, this.#ownWorkspaces(), userDefinedOrder),
            own.length == 0 ? TemplateMessages.noDatabasesYet() : TemplateMessages.nothingPublished());
    }

    #renderOthersTree() {
        if (!this.#othersTab) return;
        this.#showEntries(this.#othersTab, buildSchoolEntries(this.#templates.filter(t => !this.#isOwn(t))),
            TemplateMessages.nothingPublishedByOthers());
    }

    #showEntries(tab: TemplateTab, entries: TemplateTreeEntry[], hintIfEmpty: string) {
        tab.treeview.setVisible(entries.length > 0);
        tab.treeview.setEntries(entries);
        tab.hintDiv.textContent = entries.length > 0 ? "" : hintIfEmpty;
        tab.hintDiv.style.display = entries.length > 0 ? "none" : "";
    }

    // ---------------------------------------------------------------- properties and content

    #renderRight() {
        clear(this.#rightDiv);
        let entry = this.#selected;
        if (!entry?.template) {
            this.#rightDiv.append(h("div", { class: "jo_fpv_hint", text: TemplateMessages.noDatabaseSelected() }));
            return;
        }
        this.#rightDiv.append(this.#createPropertiesCard(entry));
        if (this.#isOwn(entry.template)) this.#rightDiv.append(this.#createContentCard(entry));
    }

    #createPropertiesCard(entry: TemplateTreeEntry): HTMLDivElement {
        let template = entry.template;
        let isOwn = this.#isOwn(template);
        // a database which has never been uploaded needs a content before it can be published
        let contentMissing = template.has_content === false;
        let canUpload = isOwn && entry.workspaceId != null;

        let nameInput = h("input", { type: "text", class: "jo_fpv_input", value: template.name, maxLength: 80 });
        let descriptionInput = h("textarea", { class: "jo_fpv_input", rows: 6, maxLength: 5000 });
        descriptionInput.value = template.description ?? "";

        let publishedToSelect = h("select", { class: "jo_fpv_input" });
        for (let value of [0, 1, 2, 3]) {
            let allowed = value <= template.max_published_to && (value == 0 || !contentMissing || canUpload);
            if (!allowed && value != template.published_to) continue;
            publishedToSelect.append(h("option", { value: String(value), text: TemplateMessages.publishedToOption(value, isOwn) }));
        }
        publishedToSelect.value = String(template.published_to);

        let save = () => {
            let request = {
                databaseId: template.id, name: nameInput.value.trim(), description: descriptionInput.value,
                publishedTo: Number.parseInt(publishedToSelect.value)
            };
            let send = () => this.run(async () => {
                if (contentMissing && canUpload && request.publishedTo > 0 && request.name) {
                    await new TemplateUploader().publishDatabaseOfWorkspace(entry.workspaceId, this.main);
                }
                this.#updateLoadedDatabases(await TemplateService.updateProperties(request));
                await this.#load();
                this.showMessage(TemplateMessages.saved());
            });
            if (!isOwn && request.publishedTo < PUBLISHED_TO_SCHOOL) {
                let undoHint = template.owner_name ? TemplateMessages.onlyOwnerCanUndo() : TemplateMessages.cantBeUndone();
                this.confirm(TemplateMessages.revokeTitle(), TemplateMessages.revokeText(template.name) + " " + undoHint,
                    TemplateMessages.revoke(), TemplateMessages.cancel(), send);
            } else {
                send();
            }
        };

        return h("div", { class: "jo_fpv_card" },
            h("div", { class: "jo_fpv_cardTitle", text: TemplateMessages.properties() }),
            this.labeled(TemplateMessages.name(), nameInput),
            this.labeled(TemplateMessages.description(), descriptionInput),
            this.labeled(TemplateMessages.publishedTo(), publishedToSelect),
            h("div", { class: "jo_fpv_label" },
                h("span", { text: TemplateMessages.owner() }),
                h("div", { class: "jo_fpv_value", text: template.owner_name || TemplateMessages.unknownOwner() })),
            h("div", { class: "jo_fpv_cardButtons" }, this.button(TemplateMessages.save(), "primary", save)));
    }

    #createContentCard(entry: TemplateTreeEntry): HTMLDivElement {
        let template = entry.template;
        let card = h("div", { class: "jo_fpv_card" },
            h("div", { class: "jo_fpv_cardTitle", text: TemplateMessages.updateContent() }));

        if (entry.workspaceId == null) {
            card.append(h("div", { class: "jo_fpv_value", text: TemplateMessages.noWorkspace() }));
            return card;
        }

        if (template.has_content === false) {
            card.append(h("div", { class: "jo_fpv_value", text: TemplateMessages.notUploadedYet(entry.workspaceName) }));
            return card;
        }

        card.append(
            h("div", { class: "jo_fpv_value", text: TemplateMessages.updateContentText(entry.workspaceName) }),
            h("div", { class: "jo_fpv_cardButtons" }, this.button(TemplateMessages.upload(), "primary", () => this.run(async () => {
                await new TemplateUploader().publishDatabaseOfWorkspace(entry.workspaceId, this.main);
                this.showMessage(TemplateMessages.uploaded(template.name));
            }))));
        return card;
    }

    /**
     * The settings dialog and the menu item for uploading the current state use the databases which are already loaded.
     */
    #updateLoadedDatabases(template: EditableTemplate) {
        for (let workspace of new Set([...this.main.workspaceList, ...this.#ownWorkspaces()])) {
            let database = workspace.database;
            if (database?.id != template.id) continue;
            database.name = template.name;
            database.description = template.description;
            database.published_to = template.published_to;
        }
    }
}
