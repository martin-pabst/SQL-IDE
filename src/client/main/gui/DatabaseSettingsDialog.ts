import { clear, h } from "../../../tools/HtmlBuilder.js";
import { copyTextToClipboard } from "../../../tools/HtmlTools.js";
import { TemplateUploader } from "../../../tools/TemplateUploader.js";
import type { GetDatabaseSettingsResponse, Secrets } from "../../communication/Data.js";
import type { Workspace } from "../../workspace/Workspace.js";
import type { Main } from "../Main.js";
import { FullPageView } from "./FullPageView.js";
import { DatabaseDialogMessages as Messages } from "./language/DatabaseDialogMessages.js";
import { TemplateMessages } from "./language/TemplateMessages.js";

/**
 * Properties of the workspace's database and access codes for other users. Users who must not change the settings only
 * see name, owner and description.
 */
export class DatabaseSettingsDialog extends FullPageView {

    #contentDiv: HTMLDivElement;

    constructor(main: Main, private workspace: Workspace) {
        super(main, Messages.settingsTitle(), "jo_databaseSettings");
        this.headingButtons.append(this.button(Messages.close(), "default", () => this.close()));
        this.#contentDiv = h("div", { class: "jo_fpv_centered jo_scrollable" });
        this.body.append(this.#contentDiv);
    }

    protected onOpen() {
        this.#contentDiv.textContent = Messages.loading();
        this.main.networkManager.getDatabaseSettings(this.workspace.id, response => this.#render(response),
            message => {
                clear(this.#contentDiv);
                this.showMessage(Messages.error(message), true);
            });
    }

    #render(response: GetDatabaseSettingsResponse) {
        // these values may have been changed since the database was loaded, e.g. by the school admin
        let database = this.workspace.database;
        database.name = response.name ?? database.name;
        database.description = response.description ?? database.description;
        database.published_to = response.publishedTo;

        clear(this.#contentDiv);
        this.#contentDiv.append(this.#createPropertiesCard(response));
        if (response.secrets != null) this.#contentDiv.append(this.#createSecretsCard(response.secrets));
    }

    #createPropertiesCard(response: GetDatabaseSettingsResponse): HTMLDivElement {
        let database = this.workspace.database;
        let mayEdit = response.secrets != null;

        let nameInput = h("input", { type: "text", class: "jo_fpv_input", value: database.name, maxLength: 80, readOnly: !mayEdit });
        let descriptionInput = h("textarea", { class: "jo_fpv_input", rows: 6, maxLength: 5000, readOnly: !mayEdit });
        descriptionInput.value = database.description ?? "";

        let ownerText = response.owner;
        if (mayEdit && !response.userIsOwner) ownerText += " " + Messages.ownerWithoutWorkspace();

        let card = this.card(Messages.properties(),
            this.labeled(Messages.name(), nameInput),
            this.labeled(Messages.description(), descriptionInput),
            h("div", { class: "jo_fpv_label" },
                h("span", { text: Messages.owner() }),
                h("div", { class: "jo_fpv_value", text: ownerText })));

        if (!mayEdit) return card;

        let publishedToSelect = h("select", { class: "jo_fpv_input" });
        let maxPublishedTo = this.#maxPublishedTo();
        for (let value of [0, 1, 2, 3]) {
            if (value > maxPublishedTo && value != response.publishedTo) continue;
            publishedToSelect.append(h("option", { value: String(value), text: TemplateMessages.publishedToOption(value, response.userIsOwner) }));
        }
        publishedToSelect.value = String(response.publishedTo);

        card.append(
            this.labeled(Messages.publishAsTemplate(), publishedToSelect),
            h("div", { class: "jo_fpv_note", text: Messages.publishHint() }),
            h("div", { class: "jo_fpv_cardButtons" }, this.button(Messages.save(), "primary",
                () => this.run(() => this.#save(nameInput.value.trim(), Number.parseInt(publishedToSelect.value), descriptionInput.value)))));
        return card;
    }

    /** same rules as on the server */
    #maxPublishedTo(): number {
        let user = this.main.user;
        if (user.is_admin || user.username == 'DB-Vorlagen') return 3;
        if (user.is_schooladmin || user.is_teacher) return 2;
        return 1;
    }

    #createSecretsCard(secrets: Secrets): HTMLDivElement {
        let rows = (<const>["read", "write", "ddl"]).map(kind => {
            let code = h("code", { class: "jo_fpv_secret", text: secrets[kind] });
            let copyButton = this.button(Messages.copy(), "default", () => {
                copyTextToClipboard(code.textContent);
                this.showMessage(Messages.copied());
            });
            let newCodeButton = this.button(Messages.newCode(), "default", () => this.run(async () => {
                code.textContent = await new Promise<string>((resolve, reject) =>
                    this.main.networkManager.setNewSecret(this.workspace.id, kind, resolve, message => reject(new Error(message))));
            }));
            return [h("span", { text: Messages.secretKind(kind) }), code, copyButton, newCodeButton];
        });

        return this.card(Messages.accessCodes(),
            h("div", { class: "jo_fpv_note", text: Messages.accessCodesHint() }),
            h("div", { class: "jo_fpv_secrets" }, ...rows.flat()));
    }

    async #save(name: string, publishedTo: number, description: string) {
        if (name == "") throw new Error(Messages.nameMissing());

        await new Promise<void>((resolve, reject) => this.main.networkManager.setNameAndPublishedTo(this.workspace.id,
            name, publishedTo, description, resolve, message => reject(new Error(message))));

        let database = this.workspace.database;
        let publishedForTheFirstTime = database.published_to == 0 && publishedTo > 0;

        this.workspace.name = name;
        this.workspace.saved = false;
        let node = this.main.projectExplorer.workspaceTreeview.findNodeByElement(this.workspace);
        if (node) node.caption = name;

        database.name = name;
        database.published_to = publishedTo;
        database.description = description;

        this.close(() => {
            if (publishedForTheFirstTime) {
                new TemplateUploader().uploadCurrentDatabase(this.workspace.id, this.main, null, "publishDatabaseAsTemplate");
            }
        });
    }
}
