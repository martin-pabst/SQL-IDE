import { Main } from "../Main.js";
import jQuery from "jquery";
import { FileProtectionMessages } from "./language/FileProtectionMessages.js";
import { HelperMessages } from "./language/HelperMessages.js";

export type HelperDirection = "top" | "bottom" | "left" | "right";

export class Helper {

    public static openHelper(text: string, targetElement: JQuery<HTMLElement>, direction: HelperDirection) {

        let $helper = jQuery('.jo_arrow_box');
        $helper.removeClass(['jo_arrow_box_left', 'jo_arrow_box_right', 'jo_arrow_box_top', 'jo_arrow_box_bottom']);

        $helper.addClass('jo_arrow_box_' + direction);

        $helper.css({ left: '', right: '', top: '', bottom: '' });

        let to = targetElement.offset();
        let b = jQuery('body');

        let delta: number = 34;

        switch (direction) {
            case "bottom": $helper.css({
                left: to.left + targetElement.width() / 2 - delta,
                bottom: b.height() - to.top + delta
            });
                break;
            case "top": $helper.css({
                left: to.left + targetElement.width() / 2 - delta,
                top: to.top + targetElement.height() + 26
            });
                break;
            case "left": $helper.css({
                left: to.left + targetElement.width() + delta,
                top: to.top + targetElement.height() / 2 - delta
            });
                break;
            case "right": $helper.css({
                right: b.width() - to.left,
                top: to.top + targetElement.height() / 2 - delta
            });
                break;
        }

        $helper.find('span').html(text);

        let $button = $helper.find('.jo_button');
        $button.on('click', (e) => {
            e.stopPropagation();
            $button.off('click');
            Helper.close();
        });

        $helper.fadeIn(800);

    }

    static close() {
        let $helper = jQuery('.jo_arrow_box');
        $helper.fadeOut(800);
    }


    static showHelper(id: string, mainBase: Main, $element?: JQuery<HTMLElement>) {

        let main: Main;
        if(mainBase instanceof Main){
            main = mainBase;
        } else {
            return;
        }

        let user = main.user;
        if(user == null) return;

        let helperHistory = main.guiState.helperHistory;

        let flag = id + "Done";

        if (helperHistory != null && (helperHistory[flag] == null || !helperHistory[flag])) {
            helperHistory[flag] = true;
            main.networkManager.sendUpdateGuiState(false);

            let text: string = "";
            let direction: HelperDirection = "left";

            switch (id) {
                case "newDatabaseHelper":
                    text = HelperMessages.newDatabase();
                    direction = "left";
                    break;
                case "newSQLFileHelper":
                    text = HelperMessages.newSQLFile();
                    direction = "left";
                    break;
                case "homeButtonHelper":
                    text = HelperMessages.homeButton();
                    direction = "top";
                    $element = jQuery('.img_home');
                    break;
                case "playButtonHelper":
                    text = HelperMessages.playButton();
                    direction = "top";
                    break;
                case "fileProtectionHelper":
                    text = FileProtectionMessages.helperText();
                    // the file may be anywhere in the treeview: open the box where there is enough space
                    direction = $element.offset().top < window.innerHeight / 2 ? "top" : "bottom";
                    break;
                case "consoleHelper":
                    text = HelperMessages.console();
                    direction = "bottom";
            }

            if (text != "" && $element != null && $element.length > 0) {
                Helper.openHelper(text, $element, direction);
            }

        }

    }



}