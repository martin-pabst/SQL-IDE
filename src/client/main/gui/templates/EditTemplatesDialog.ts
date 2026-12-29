import { clear, h } from "../../../../tools/HtmlBuilder.js";
import { TemplateUploader } from "../../../../tools/TemplateUploader.js";
import type { EditableTemplate } from "../../../communication/Data.js";
import type { Main } from "../../Main.js";
import { FullPageView } from "../FullPageView.js";
import { TemplateMessages } from "../language/TemplateMessages.js";
import { TemplateService } from "./TemplateService.js";

const PUBLISHED_TO_SCHOOL = 2;

/**
 * "Edit templates" (main menu): list of the own templates on the left, on the right: properties of the selected
 * template and update of its content. School admins additionally see (and edit) all templates which are published to
 * their whole school, e.g. those of teachers who have left the school.
 */
export class EditTemplatesDialog extends FullPageView {

    #listDiv: HTMLDivElement;
    #rightDiv: HTMLDivElement;
    #messageDiv: HTMLDivElement;

    #templates: EditableTemplate[] = [];
    #selected?: EditableTemplate;

    #showOwn: boolean = true;
    #showOthers: boolean = true;
    #filterText: string = "";

    #busy: boolean = false;

    constructor(main: Main) {
        super(main, TemplateMessages.title(), "jo_editTemplates");
        this.headingButtons.append(this.button(TemplateMessages.close(), "default", () => this.close()));

        this.#listDiv = h("div", { class: "jo_fpv_list jo_scrollable" });
        this.#rightDiv = h("div", { class: "jo_fpv_right jo_scrollable" });
        this.#messageDiv = h("div", { class: "jo_fpv_message", role: "status", style: { display: "none" } });

        let filterInput = h("input", { type: "text", class: "jo_fpv_input jo_fpv_filterInput", placeholder: TemplateMessages.filterPlaceholder() });
        filterInput.addEventListener("input", () => {
            this.#filterText = filterInput.value.trim().toLowerCase();
            this.#onFilterChanged();
        });

        let left = h("div", { class: "jo_fpv_left" });
        if (main.user.is_admin || main.user.is_schooladmin) {
            left.append(h("div", { class: "jo_fpv_toggleBar" },
                this.#toggleButton(TemplateMessages.ownTemplates(), checked => this.#showOwn = checked),
                this.#toggleButton(TemplateMessages.otherTemplates(), checked => this.#showOthers = checked)));
        }
        left.append(filterInput, this.#listDiv);

        this.body.append(this.#messageDiv, h("div", { class: "jo_fpv_columns" }, left, this.#rightDiv));
    }

    protected onOpen() {
        this.#listDiv.textContent = TemplateMessages.loading();
        this.#run(() => this.#load());
    }

    /** initially checked */
    #toggleButton(caption: string, onChange: (checked: boolean) => void): HTMLButtonElement {
        let checked = true;
        let button = h("button", { type: "button", class: "jo_fpv_toggleButton checked", text: caption, "aria-pressed": "true" });
        button.addEventListener("click", () => {
            checked = !checked;
            button.classList.toggle("checked", checked);
            button.setAttribute("aria-pressed", String(checked));
            onChange(checked);
            this.#onFilterChanged();
        });
        return button;
    }

    #showMessage(text: string, isError: boolean = false) {
        this.#messageDiv.textContent = text;
        this.#messageDiv.classList.toggle("jo_fpv_error", isError);
        this.#messageDiv.style.display = text ? "" : "none";
    }

    async #run(action: () => Promise<void>) {
        if (this.#busy) return;
        this.#busy = true;
        this.#showMessage("");
        try {
            await action();
        } catch (e) {
            this.#showMessage(TemplateMessages.error((<Error>e).message), true);
        }
        this.#busy = false;
    }

    async #load() {
        try {
            this.#templates = await TemplateService.getEditableTemplates();
        } catch (e) {
            clear(this.#listDiv);
            throw e;
        }
        this.#selected = this.#templates.find(t => t.id == this.#selected?.id);
        this.#selectVisibleTemplate();
        this.#renderList();
        this.#renderRight();
    }

    #isOwn(template: EditableTemplate): boolean {
        return template.owner_id == this.main.user.id;
    }

    #ownerName(template: EditableTemplate): string {
        return template.owner_name || TemplateMessages.unknownOwner();
    }

    // ---------------------------------------------------------------- list

    #visibleTemplates(): EditableTemplate[] {
        return this.#templates.filter(t => (this.#isOwn(t) ? this.#showOwn : this.#showOthers) &&
            [t.name, t.description, this.#ownerName(t)].some(s => (s ?? "").toLowerCase().includes(this.#filterText)));
    }

    /** if the selected template isn't visible any more then the first visible one gets selected */
    #selectVisibleTemplate() {
        let visible = this.#visibleTemplates();
        if (!visible.includes(this.#selected)) this.#selected = visible[0];
    }

    #onFilterChanged() {
        let selectedBefore = this.#selected;
        this.#selectVisibleTemplate();
        this.#renderList();
        // don't discard the user's changes if the same template is still selected
        if (this.#selected !== selectedBefore) this.#renderRight();
    }

    #renderList() {
        clear(this.#listDiv);
        let visible = this.#visibleTemplates();
        if (visible.length == 0) {
            this.#listDiv.append(h("div", {
                class: "jo_fpv_hint",
                text: this.#templates.length == 0 ? TemplateMessages.noTemplatesYet() : TemplateMessages.noMatches()
            }));
        }
        for (let template of visible) {
            let meta = TemplateMessages.publishedToCaption(template.published_to);
            if (!this.#isOwn(template)) meta = this.#ownerName(template) + " · " + meta;
            let item = h("div", { class: "jo_fpv_listItem" + (template === this.#selected ? " active" : "") },
                h("div", { class: "jo_fpv_listTitle", text: template.name, title: template.name }),
                h("div", { class: "jo_fpv_listMeta", text: meta, title: meta }));
            item.addEventListener("click", () => {
                if (this.#selected === template) return;
                this.#selected = template;
                this.#showMessage("");
                this.#renderList();
                this.#renderRight();
            });
            this.#listDiv.append(item);
        }
    }

    // ---------------------------------------------------------------- properties and content

    #renderRight() {
        clear(this.#rightDiv);
        let template = this.#selected;
        if (!template) return;
        this.#rightDiv.append(this.#createPropertiesCard(template));
        if (this.#isOwn(template)) this.#rightDiv.append(this.#createContentCard(template));
    }

    #createPropertiesCard(template: EditableTemplate): HTMLDivElement {
        let isOwn = this.#isOwn(template);

        let nameInput = h("input", { type: "text", class: "jo_fpv_input", value: template.name, maxLength: 80 });
        let descriptionInput = h("textarea", { class: "jo_fpv_input", rows: 6, maxLength: 5000 });
        descriptionInput.value = template.description ?? "";

        let publishedToSelect = h("select", { class: "jo_fpv_input" });
        for (let value of [0, 1, 2, 3]) {
            if (value > template.max_published_to && value != template.published_to) continue;
            publishedToSelect.append(h("option", { value: String(value), text: TemplateMessages.publishedToOption(value, isOwn) }));
        }
        publishedToSelect.value = String(template.published_to);

        let save = () => {
            let request = {
                databaseId: template.id, name: nameInput.value.trim(), description: descriptionInput.value,
                publishedTo: Number.parseInt(publishedToSelect.value)
            };
            let send = () => this.#run(async () => {
                this.#updateLoadedDatabases(await TemplateService.updateProperties(request));
                await this.#load();
                this.#showMessage(TemplateMessages.saved());
            });
            if (!isOwn && request.publishedTo < PUBLISHED_TO_SCHOOL) {
                let undoHint = template.owner_name ? TemplateMessages.onlyOwnerCanUndo() : TemplateMessages.cantBeUndone();
                this.confirm(TemplateMessages.revokeTitle(), TemplateMessages.revokeText(template.name) + " " + undoHint,
                    TemplateMessages.revoke(), TemplateMessages.cancel(), send);
            } else {
                send();
            }
        };

        let labeled = (caption: string, input: HTMLElement) =>
            h("label", { class: "jo_fpv_label" }, h("span", { text: caption }), input);

        return h("div", { class: "jo_fpv_card" },
            h("div", { class: "jo_fpv_cardTitle", text: TemplateMessages.properties() }),
            labeled(TemplateMessages.name(), nameInput),
            labeled(TemplateMessages.description(), descriptionInput),
            labeled(TemplateMessages.publishedTo(), publishedToSelect),
            h("div", { class: "jo_fpv_label" },
                h("span", { text: TemplateMessages.owner() }),
                h("div", { class: "jo_fpv_value", text: this.#ownerName(template) })),
            h("div", { class: "jo_fpv_cardButtons" }, this.button(TemplateMessages.save(), "primary", save)));
    }

    #createContentCard(template: EditableTemplate): HTMLDivElement {
        let card = h("div", { class: "jo_fpv_card" },
            h("div", { class: "jo_fpv_cardTitle", text: TemplateMessages.updateContent() }));

        if (template.workspace_id == null) {
            card.append(h("div", { class: "jo_fpv_value", text: TemplateMessages.noWorkspace() }));
            return card;
        }

        card.append(
            h("div", { class: "jo_fpv_value", text: TemplateMessages.updateContentText(template.workspace_name) }),
            h("div", { class: "jo_fpv_cardButtons" }, this.button(TemplateMessages.upload(), "primary", () => this.#run(async () => {
                await new TemplateUploader().publishDatabaseOfWorkspace(template.workspace_id, this.main);
                this.#showMessage(TemplateMessages.uploaded(template.name));
            }))));
        return card;
    }

    /**
     * The settings dialog and the menu item for uploading the current state use the databases which are already loaded.
     */
    #updateLoadedDatabases(template: EditableTemplate) {
        for (let workspace of this.main.workspaceList) {
            let database = workspace.database;
            if (database?.id != template.id) continue;
            database.name = template.name;
            database.description = template.description;
            database.published_to = template.published_to;
        }
    }
}
