import { lm } from "../../../../tools/language/LanguageManager";

export class GuiMessages {
    static Shortcuts = () => lm({
        "de": "Tastaturkommandos (shortcuts)",
        "en": "Keyboard shortcuts",
        "fr": "Raccourcis clavier"
    })

        static LinebreakOnOff = () => lm({
        "de": "Automatischer Zeilenumbruch ein/aus",
        "en": "Automatic line break on/off",
        "fr": "Retour à la ligne automatique activé/désactivé",
    })

    static RollbackProtected = () => lm({
        "de": "Diese Anweisung ist geschützt und kann nicht rückgängig gemacht werden.",
        "en": "This statement is protected and can't be rolled back.",
        "fr": "Cette instruction est protégée et ne peut pas être annulée.",
    })

    static DatabaseTree = () => lm({
        "de": "DB (Baum)",
        "en": "DB (tree)",
        "fr": "BD (arborescence)",
    })

}
