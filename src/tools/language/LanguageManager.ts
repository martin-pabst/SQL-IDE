import type { Main } from "../../client/main/Main";
import { openContextMenu } from "../HtmlTools";
import { LanguageManagerMessages } from "./LanguagemanagerMessages";
import { translateStaticTexts } from "./StaticTexts";


type Language = {
    id: string,
    name: string,
    iconClass: string
}

export type TranslatedText = () => string;

export var currentLanguageId: string = "de";
export var languages: Language[] = [
    {
        id: 'de',
        name: 'deutsch',
        iconClass: 'img_flag-german'
    }, {
        id: 'en',
        name: "english",
        iconClass: 'img_flag-english'
    }, {
        id: 'fr',
        name: "français",
        iconClass: 'img_flag-french'
    }
]

export type ErrormessageWithId = {
    message: string,
    id: string
}

export function lm(map: Record<string, string>, languageId: string = currentLanguageId): string {
    let template = map[languageId];
    if(!template){
        for(let lang of languages){
            template = map[lang.id];
            if(template) break;
        }
        if(!template){
            return "Missing template for language " + languageId;
        }
    }

    return template;
}

export function lInterval(map: Record<string, [number, number]>): [number, number] {
    let interval = map[currentLanguageId];
    if(!interval){
        for(let lang of languages){
            interval = map[lang.id];
            if(interval) break;
        }
        if(!interval){
            return [0, 0];
        }
    }

    return interval;
}

export function le(map: Record<string, string>): ErrormessageWithId {
    let template = map[currentLanguageId];
    if(!template){
        for(let lang of languages){
            template = map[lang.id];
            if(template) break;
        }
        if(!template){
            return {
                id: "MissingTemplate",
                message: "Missing template for language " + currentLanguageId
            }
        }
    }

    let id = map["id"] || "no id";

    return {
        message: template,
        id: id
    }
}

export function isLanguageId(lang: string | null | undefined): boolean {
    return languages.some(language => language.id == lang);
}

/** Unknown languages are ignored. */
export function setLanguageId(lang: string){
    if(isLanguageId(lang)) currentLanguageId = lang;
}

/**
 * Language of the full IDE. It is part of the user's gui state (GuiState.language), so it is known only after login.
 * The login page uses the language which has been used last in this browser.
 */
export class LanguageManager {

    private static readonly storageKey = "sql-ide-language";

    constructor(private main: Main, private rootHtmlElement: HTMLElement){
    }

    /** language of the login page */
    initBeforeLogin(){
        let language = [this.readLastLanguage(), navigator.language?.substring(0, 2)].find(isLanguageId);
        this.activateLanguage(language ?? "de");
    }

    /** Has to be called before the GUI is built because most of the texts are set only once. */
    initAfterLogin(){
        let language = this.main.guiState.language;
        if(!isLanguageId(language)) language = "de";
        this.main.guiState.language = language;

        this.activateLanguage(language);
        this.storeLastLanguage(language);
        this.initLanguageSelector();
    }

    private activateLanguage(language: string){
        setLanguageId(language);
        document.documentElement.lang = language;
        translateStaticTexts(this.rootHtmlElement);
    }

    private initLanguageSelector(){
        let selectorDiv = this.rootHtmlElement.getElementsByClassName('languageElement')[0];
        if(!selectorDiv) return;

        this.showFlagOfChosenLanguage(selectorDiv);

        selectorDiv.addEventListener('click', () => {
            let rectangle = selectorDiv.getBoundingClientRect();
            openContextMenu(languages.filter(la => la.id != this.main.guiState.language).map(la => ({
                callback: () => {
                    this.chooseLanguage(la.id);
                    this.showFlagOfChosenLanguage(selectorDiv);
                    alert(LanguageManagerMessages.alertMessage(la.id));
                },
                caption: la.name,
                iconClass: la.iconClass
            })), rectangle.left, rectangle.bottom + 2);
        });
    }

    /**
     * Only stores the language: the GUI has already been built with the texts of the current one, so the
     * new language gets active with the next login.
     */
    private chooseLanguage(language: string){
        this.main.guiState.language = language;
        this.main.networkManager.sendUpdateGuiState(false);
        this.storeLastLanguage(language);
    }

    private showFlagOfChosenLanguage(selectorDiv: Element){
        for(let language of languages){
            selectorDiv.classList.toggle(language.iconClass, language.id == this.main.guiState.language);
        }
    }

    // localStorage throws an exception if the browser blocks it
    private readLastLanguage(): string | null {
        try {
            return localStorage.getItem(LanguageManager.storageKey);
        } catch (e) {
            return null;
        }
    }

    private storeLastLanguage(language: string){
        try {
            localStorage.setItem(LanguageManager.storageKey, language);
        } catch (e) {
            // The login page then uses the browser's language.
        }
    }

}
