import { h } from "../../../tools/HtmlBuilder.js";
import type { Main } from "../Main.js";
import { Helper } from "./Helper.js";
import '/assets/css/fullpageview.css';

/**
 * View which covers the whole page (it hides #main while it is open), ported from the Online-IDE. The browser's back
 * button closes it (WindowStateManager.registerOneTimeBackButtonListener), as does close().
 */
export abstract class FullPageView {

    protected root: HTMLDivElement;
    protected headingButtons: HTMLDivElement;
    protected body: HTMLDivElement;

    #isOpen: boolean = false;
    #closeModal: () => void = null;

    constructor(protected main: Main, title: string, cssClass: string) {
        this.headingButtons = h("div", { class: "jo_fpv_headingButtons" });
        this.body = h("div", { class: "jo_fpv_body" });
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

    /** closes the view via the browser history */
    close() {
        if (this.#isOpen) window.history.back();
    }

    #onClosed() {
        this.#isOpen = false;
        this.#closeModal?.();
        this.root.remove();
        document.getElementById("main").style.visibility = "visible";
    }

    protected abstract onOpen(): void;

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
