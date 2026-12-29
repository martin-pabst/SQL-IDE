import { Main } from "../Main.js";
import { openContextMenu, ContextMenuItem } from "../../../tools/HtmlTools.js";
import jQuery from 'jquery';
import type { UserData } from "../../communication/Data.js";
import { UserMenuMessages } from "./language/UserMessages.js";
import { PasswordChanger } from "./PasswordChanger.js";

export class UserMenu {



    constructor(private main: Main){

    }

    init(user: UserData){
        let $userSettingsButton = jQuery('#buttonUserSettings');
        let that = this;

        if(user.vidis_akronym){
            $userSettingsButton.css("display", "none");
        } else {
            $userSettingsButton.on("click", (e) => {
    
                let contextMenuItems: ContextMenuItem[] = [
                    {
                        caption: UserMenuMessages.changePassword() + "...",
                        callback: () => {
                            let passwortChanger = new PasswordChanger(that.main);
                            passwortChanger.open();
                        }
                    }
                ]
    
    
                openContextMenu(contextMenuItems, $userSettingsButton.offset().left, $userSettingsButton.offset().top + $userSettingsButton.height());
    
            });
        }


    }


}
