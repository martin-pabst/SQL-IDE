import { h } from "../../../tools/HtmlBuilder.js";
import { ajax } from "../../communication/AjaxHelper.js";
import type { Main } from "../Main.js";
import { FullPageView } from "./FullPageView.js";
import { UserMenuMessages } from "./language/UserMessages.js";

export class PasswordChanger extends FullPageView {

    constructor(main: Main) {
        super(main, UserMenuMessages.changePassword(), "jo_changePassword");
        this.headingButtons.append(this.button(UserMenuMessages.close(), "default", () => this.close()));
    }

    protected onOpen() {
        let passwordInput = (autocomplete: string) =>
            h("input", { type: "password", class: "jo_fpv_input", autocomplete, required: true });

        let oldPassword = passwordInput("current-password");
        let newPassword1 = passwordInput("new-password");
        let newPassword2 = passwordInput("new-password");

        let submitButton = this.button(UserMenuMessages.changePassword(), "primary", null);
        submitButton.type = "submit";

        // a form, so that the enter key submits it
        let form = h("form", { class: "jo_fpv_form" },
            h("div", { class: "jo_fpv_value jo_fpv_multiline", text: UserMenuMessages.changePasswordDescription() }),
            this.labeled(UserMenuMessages.oldPassword(), oldPassword),
            this.labeled(UserMenuMessages.newPassword(), newPassword1),
            this.labeled(UserMenuMessages.repeatNewPassword(), newPassword2),
            h("div", { class: "jo_fpv_cardButtons" }, submitButton));

        form.addEventListener("submit", event => {
            event.preventDefault();
            if (newPassword1.value != newPassword2.value) {
                this.showMessage(UserMenuMessages.passwordsDontMatch(), true);
                return;
            }
            this.run(async () => {
                submitButton.disabled = true;
                this.showMessage(UserMenuMessages.pleaseWait());
                try {
                    await new Promise<void>((resolve, reject) =>
                        ajax("changePassword", { oldPassword: oldPassword.value, newPassword: newPassword1.value },
                            () => resolve(), message => reject(new Error(message))));
                    form.reset();
                    this.showMessage(UserMenuMessages.settingPasswordSuccessful());
                } finally {
                    submitButton.disabled = false;
                }
            });
        });

        this.body.append(h("div", { class: "jo_fpv_centered jo_scrollable" },
            h("div", { class: "jo_fpv_card" }, form)));
        oldPassword.focus();
    }
}
