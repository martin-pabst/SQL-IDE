import { h, type HChild } from "../../../tools/HtmlBuilder.js";
import type { Main } from "../Main.js";
import { Helper } from "./Helper.js";
import { DatabaseDialogMessages } from "./language/DatabaseDialogMessages.js";
import '/assets/css/fullpageview.css';

/**
 * View which covers the whole page (it hides #main while it is open), ported from the Online-IDE. The browser's back
 * button closes it (WindowStateManager.registerOneTimeBackButtonListener), as does close().
 */
export abstract class FullPageView {

    protected root: HTMLDivElement;
    protected headingButtons: HTMLDivElement;
    protected body: HTMLDivElement;

    #messageDiv: HTMLDivElement;

    #isOpen: boolean = false;
    #isClosing: boolean = false;
    #afterClose: (() => void)[] = [];
    #busy: boolean = false;
    #closeModal: () => void = null;

    constructor(protected main: Main, title: string, cssClass: string) {
        this.headingButtons = h("div", { class: "jo_fpv_headingButtons" });
        this.body = h("div", { class: "jo_fpv_body" });
        this.#messageDiv = h("div", { class: "jo_fpv_message", role: "status", style: { display: "none" } });
        this.body.append(this.#messageDiv);
        this.root = h("div", { class: "jo_fpv " + cssClass },
            h("div", { class: "jo_fpv_heading" },
                h("div", { class: "jo_fpv_title", text: title }),
                this.headingButtons
            ),
            this.body
        );
    }

    open() {
        if (this.#isOpen) return;
        this.#isOpen = true;
        Helper.close();     // its bubble would cover the view
        document.body.appendChild(this.root);
        document.getElementById("main").style.visibility = "hidden";
        this.main.windowStateManager.registerOneTimeBackButtonListener(() => this.#onClosed());
        this.onOpen();
    }

    /**
     * Closes the view via the browser history. This happens asynchronously, so pass everything which has to be done
     * after closing (e.g. because it changes the history itself) as afterClose.
     */
    close(afterClose?: () => void) {
        if (!this.#isOpen) {
            afterClose?.();
            return;
        }
        if (afterClose) this.#afterClose.push(afterClose);
        if (!this.#isClosing) {
            this.#isClosing = true;
            window.history.back();
        }
    }

    #onClosed() {
        this.#isOpen = false;
        this.#isClosing = false;
        this.#closeModal?.();
        this.root.remove();
        document.getElementById("main").style.visibility = "visible";
        for (let action of this.#afterClose.splice(0)) action();
    }

    protected abstract onOpen(): void;

    protected showMessage(text: string, isError: boolean = false) {
        this.#messageDiv.textContent = text;
        this.#messageDiv.classList.toggle("jo_fpv_error", isError);
        this.#messageDiv.style.display = text ? "" : "none";
    }

    /** ignores calls while an earlier action is still running, shows the message of a thrown error */
    protected async run(action: () => Promise<void>) {
        if (this.#busy) return;
        this.#busy = true;
        this.showMessage("");
        try {
            await action();
        } catch (e) {
            this.showMessage(DatabaseDialogMessages.error((<Error>e).message), true);
        }
        this.#busy = false;
    }

    protected labeled(caption: string, input: HTMLElement): HTMLLabelElement {
        return h("label", { class: "jo_fpv_label" }, h("span", { text: caption }), input);
    }

    protected card(title: string, ...children: HChild[]): HTMLDivElement {
        return h("div", { class: "jo_fpv_card" }, h("div", { class: "jo_fpv_cardTitle", text: title }), ...children);
    }

    protected button(text: string, kind: "default" | "primary", onclick: () => void): HTMLButtonElement {
        return h("button", { type: "button", class: "jo_fpv_button jo_fpv_button_" + kind, text, onclick });
    }

    /**
     * Modal question over the view. Escape, a click next to the dialog and the cancel button close it without calling
     * onConfirm.
     */
    protected confirm(title: string, text: string, confirmCaption: string, cancelCaption: string, onConfirm: () => void) {
        let onKeydown = (ev: KeyboardEvent) => {
            if (ev.key != "Escape") return;
            ev.preventDefault();
            ev.stopPropagation();
            closeModal();
        };
        let closeModal = () => {
            document.removeEventListener("keydown", onKeydown, true);
            backdrop.remove();
            this.#closeModal = null;
        };
        let confirmButton = this.button(confirmCaption, "primary", () => { closeModal(); onConfirm(); });
        let backdrop = h("div", { class: "jo_fpv_modalBackdrop", role: "dialog", "aria-modal": "true" },
            h("div", { class: "jo_fpv_modal" },
                h("div", { class: "jo_fpv_modalHeader", text: title }),
                h("div", { class: "jo_fpv_modalText", text }),
                h("div", { class: "jo_fpv_modalActions" },
                    this.button(cancelCaption, "default", closeModal),
                    confirmButton)));
        backdrop.addEventListener("click", ev => { if (ev.target === backdrop) closeModal(); });
        document.addEventListener("keydown", onKeydown, true);
        this.#closeModal = closeModal;
        this.root.append(backdrop);
        confirmButton.focus();
    }
}
