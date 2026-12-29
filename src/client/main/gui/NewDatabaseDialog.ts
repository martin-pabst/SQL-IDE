import { DatabaseImportExport } from "../../../tools/DatabaseImportExport.js";
import type { LoadableDatabase } from "../../../tools/DatabaseLoader.js";
import { clear, h } from "../../../tools/HtmlBuilder.js";
import type { TreeviewNode } from "../../../tools/components/treeview/TreeviewNode.js";
import { TemplateUploader } from "../../../tools/TemplateUploader.js";
import type { CreateWorkspaceData, TemplateListEntry } from "../../communication/Data.js";
import { DatabaseTool } from "../../sqljs-worker/DatabaseTools.js";
import type { Workspace } from "../../workspace/Workspace.js";
import type { Main } from "../Main.js";
import { FullPageView } from "./FullPageView.js";
import { DatabaseDialogMessages as Messages } from "./language/DatabaseDialogMessages.js";
import pako from 'pako';

type CreateMode = "emptyDatabase" | "fromTemplate" | "useExistingDatabase" | "useDumpFile";

/**
 * On the left: the ways to create a database, on the right: name of the new database and settings of the selected way.
 */
export class NewDatabaseDialog extends FullPageView {

    #mode: CreateMode = "fromTemplate";

    #modeList: HTMLDivElement;
    #nameInput: HTMLInputElement;
    #modeCards: { [mode in CreateMode]: HTMLDivElement };
    #createButton: HTMLButtonElement;

    #templateListDiv: HTMLDivElement;
    #templates: TemplateListEntry[] = null;     // null while loading
    #selectedTemplate: TemplateListEntry;
    #showOwn: boolean = true;
    #showOthers: boolean = true;
    #filterText: string = "";

    #codeInput: HTMLInputElement;
    #dumpStatus: HTMLDivElement;
    #database: LoadableDatabase;

    constructor(main: Main, private owner_id: number, private currentlySelectedFolder: TreeviewNode<Workspace, number>) {
        super(main, Messages.newDatabaseTitle(), "jo_newDatabase");

        this.#createButton = this.button(Messages.create(), "primary", () => this.run(() => this.#create()));
        this.headingButtons.append(this.button(Messages.cancel(), "default", () => this.close()), this.#createButton);

        this.#nameInput = h("input", { type: "text", class: "jo_fpv_input", value: Messages.defaultName(), maxLength: 80 });
        this.#modeCards = {
            fromTemplate: this.#createTemplateCard(),
            emptyDatabase: this.card(Messages.emptyDatabase(), h("div", { class: "jo_fpv_value", text: Messages.emptyDatabaseText() })),
            useExistingDatabase: this.#createExistingDatabaseCard(),
            useDumpFile: this.#createDumpFileCard()
        };

        this.#modeList = h("div", { class: "jo_fpv_list jo_scrollable" });
        this.#renderModes();

        this.body.append(h("div", { class: "jo_fpv_columns" },
            h("div", { class: "jo_fpv_left" }, this.#modeList),
            h("div", { class: "jo_fpv_right jo_scrollable" },
                h("div", { class: "jo_fpv_card" }, this.labeled(Messages.databaseName(), this.#nameInput)),
                ...Object.values(this.#modeCards))));
    }

    protected onOpen() {
        this.#nameInput.select();
        this.main.networkManager.fetchTemplateList(templates => {
            this.#templates = templates.sort((t1, t2) => t1.name.localeCompare(t2.name));
            this.#renderTemplateList();
        });
    }

    #renderModes() {
        let modes: [CreateMode, string, string][] = [
            ["emptyDatabase", Messages.emptyDatabase(), Messages.emptyDatabaseMeta()],
            ["fromTemplate", Messages.fromTemplate(), Messages.fromTemplateMeta()],
            ["useExistingDatabase", Messages.existingDatabase(), Messages.existingDatabaseMeta()],
            ["useDumpFile", Messages.dumpFile(), Messages.dumpFileMeta()]
        ];

        clear(this.#modeList);
        for (let [mode, title, meta] of modes) {
            let item = h("div", { class: "jo_fpv_listItem" + (mode == this.#mode ? " active" : "") },
                h("div", { class: "jo_fpv_listTitle", text: title, title }),
                h("div", { class: "jo_fpv_listMeta", text: meta, title: meta }));
            item.addEventListener("click", () => {
                this.#mode = mode;
                this.showMessage("");
                this.#renderModes();
            });
            this.#modeList.append(item);
            this.#modeCards[mode].style.display = mode == this.#mode ? "" : "none";
        }
    }

    // ---------------------------------------------------------------- copy of a template

    #createTemplateCard(): HTMLDivElement {
        let filterInput = h("input", { type: "text", class: "jo_fpv_input", placeholder: Messages.searchTemplate() });
        filterInput.addEventListener("input", () => {
            this.#filterText = filterInput.value.trim().toLowerCase();
            this.#renderTemplateList();
        });

        this.#templateListDiv = h("div", { class: "jo_fpv_list jo_scrollable" });

        let card = this.card(Messages.fromTemplate(),
            h("div", { class: "jo_fpv_toggleBar" },
                this.#toggleButton(Messages.templatesOfOthers(), checked => this.#showOthers = checked),
                this.#toggleButton(Messages.ownDatabases(), checked => this.#showOwn = checked)),
            filterInput,
            this.#templateListDiv);
        card.classList.add("jo_fpv_fill");
        this.#renderTemplateList();
        return card;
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
            this.#renderTemplateList();
        });
        return button;
    }

    #renderTemplateList() {
        clear(this.#templateListDiv);
        if (this.#templates == null) {
            this.#templateListDiv.textContent = Messages.loading();
            return;
        }

        let visible = this.#templates.filter(t => (t.ownerId == this.main.user.id ? this.#showOwn : this.#showOthers) &&
            [t.name, t.description, t.ownerName].some(s => (s ?? "").toLowerCase().includes(this.#filterText)));

        // never create a copy of a template which the user doesn't see
        if (!visible.includes(this.#selectedTemplate)) this.#selectedTemplate = undefined;

        if (visible.length == 0) {
            this.#templateListDiv.append(h("div", { class: "jo_fpv_hint", text: Messages.noTemplates() }));
        }

        for (let template of visible) {
            // name and description are texts of other users, so they are set as text, not as html
            let title = template.ownerName ? `${template.name} (${Messages.by(template.ownerName)})` : template.name;
            let item = h("div", { class: "jo_fpv_listItem" + (template === this.#selectedTemplate ? " active" : "") },
                h("div", { class: "jo_fpv_listTitle", text: title, title }),
                h("div", { class: "jo_fpv_listMeta", text: template.description, title: template.description }));
            item.addEventListener("click", () => {
                this.#selectedTemplate = template;
                this.showMessage("");
                this.#templateListDiv.querySelector(".active")?.classList.remove("active");
                item.classList.add("active");
            });
            this.#templateListDiv.append(item);
        }
    }

    // ---------------------------------------------------------------- database of another user, dump file

    #createExistingDatabaseCard(): HTMLDivElement {
        this.#codeInput = h("input", { type: "text", class: "jo_fpv_input" });
        return this.card(Messages.existingDatabase(),
            h("div", { class: "jo_fpv_value", text: Messages.existingDatabaseText() }),
            this.labeled(Messages.accessCode(), this.#codeInput));
    }

    #createDumpFileCard(): HTMLDivElement {
        let fileInput = h("input", { type: "file", accept: ".sqLite,.sql,.zip" });
        fileInput.addEventListener("change", () => {
            this.#importFile(fileInput.files).then(() => fileInput.value = "");
        });

        let dropZone = h("div", { class: "jo_fpv_dropZone", text: Messages.dropFile() });
        dropZone.addEventListener("dragover", event => {
            event.stopPropagation();
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
        });
        dropZone.addEventListener("drop", event => {
            event.stopPropagation();
            event.preventDefault();
            this.#importFile(event.dataTransfer.files);
        });

        this.#dumpStatus = h("div", { class: "jo_fpv_value" });

        return this.card(Messages.dumpFile(),
            h("div", { class: "jo_fpv_value", text: Messages.dumpFileText() }),
            fileInput, dropZone, this.#dumpStatus);
    }

    #importFile(files: FileList) {
        return this.run(async () => {
            if (files.length == 0) return;
            this.#database = undefined;
            this.#dumpStatus.textContent = "";

            let db: LoadableDatabase = await new DatabaseImportExport().loadFromFile(files[0], this.main);

            let isDatabase: boolean = false;
            let dumpFileType = DatabaseTool.getDumpType(db.binDump);
            if (dumpFileType == "binaryCompressed") {
                isDatabase = DatabaseTool.getDumpType(pako.inflate(db.binDump)) == "binaryUncompressed";
            } else if (dumpFileType == "binaryUncompressed") {
                db.binDump = pako.deflate(db.binDump);
                isDatabase = true;
            }

            if (!isDatabase) throw new Error(Messages.noDump());

            this.#database = db;
            this.#dumpStatus.textContent = Messages.dumpRead(files[0].name);
        });
    }

    // ---------------------------------------------------------------- create

    async #create() {
        let workspaceData: CreateWorkspaceData = {
            id: null,
            isFolder: false,
            name: this.#nameInput.value.trim(),
            parent_folder_id: this.currentlySelectedFolder?.isRootNode() === false ? this.currentlySelectedFolder.externalObject.id : null
        }
        if (workspaceData.name == "") throw new Error(Messages.nameMissing());

        switch (this.#mode) {
            case "fromTemplate":
                let template = this.#selectedTemplate;
                if (!template) throw new Error(Messages.selectTemplate());
                workspaceData.template_database_id = template.id;
                if (workspaceData.name == Messages.defaultName()) workspaceData.name = template.name;
                break;
            case "useExistingDatabase":
                let code = this.#codeInput.value.trim();
                let tIndex = code.indexOf("T");
                if (tIndex == -1) throw new Error(Messages.invalidCode());
                workspaceData.otherDatabaseId = Number.parseInt(code.substring(0, tIndex));
                workspaceData.secret = code.substring(tIndex + 1);
                break;
            case "useDumpFile":
                if (!this.#database) throw new Error(Messages.uploadDumpFirst());
                break;
        }

        this.#createButton.disabled = true;
        try {
            if (this.#mode == "useDumpFile") {
                // errors are reported by the uploader, so the promise stays pending then
                new TemplateUploader().uploadCurrentDatabase(-1, this.main, this.#database.binDump,
                    "uploadBaseTemplateForWorkspace", response => {
                        workspaceData.template_id = response.newTemplateId;
                        this.run(() => this.#createWorkspace(workspaceData));
                    });
            } else {
                await this.#createWorkspace(workspaceData);
            }
        } finally {
            this.#createButton.disabled = false;
        }
    }

    async #createWorkspace(workspaceData: CreateWorkspaceData) {
        let success = await this.main.networkManager.sendCreateWorkspace(workspaceData, this.owner_id);
        if (!success) throw new Error(Messages.creationFailed());

        this.close(() => {
            let w = this.main.createNewWorkspace(workspaceData.name, this.owner_id);
            w.parent_folder_id = workspaceData.parent_folder_id;
            w.id = workspaceData.id;

            let projectExplorer = this.main.projectExplorer;

            this.main.workspaceList.push(w);

            let node = projectExplorer.workspaceTreeview.addNode(false, workspaceData.name, "img_database", w, workspaceData.parent_folder_id);
            projectExplorer.addSettingsIconToWorkspaceOrFolderNode(node);

            projectExplorer.setWorkspaceActive(w);
        });
    }
}
