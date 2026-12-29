import { lm } from "../../tools/language/LanguageManager";

export class EmbeddedMessages {

    static NewFileName = () => lm({
    "de": "Neue Datei",
    "en": "new file",
    "fr": "Nouveau fichier",
    })

    static Files = () => lm({ "de": "Dateien", "en": "Files", "fr": "Fichiers" })
    static AddFiles = () => lm({ "de": "Dateien hinzufügen", "en": "Add files", "fr": "Ajouter des fichiers" })
    static NoFile = () => lm({ "de": "Keine Datei vorhanden.", "en": "No file.", "fr": "Aucun fichier." })

    static CodeReset = () => lm({ "de": "Code Reset", "en": "Reset code", "fr": "Réinitialiser le code" })
    static CodeResetTooltip = () => lm({
        "de": "Code auf Ausgangszustand zurücksetzen",
        "en": "Reset code to its initial state",
        "fr": "Rétablir l'état initial du code"
    })
    static DatabaseReset = () => lm({ "de": "Datenbank Reset", "en": "Reset database", "fr": "Réinitialiser la base de données" })
    static DatabaseResetTooltip = () => lm({
        "de": "Datenbank auf Ausgangszustand zurücksetzen",
        "en": "Reset database to its initial state",
        "fr": "Rétablir l'état initial de la base de données"
    })

    static Warning = () => lm({ "de": "Warnung:", "en": "Warning:", "fr": "Avertissement :" })
    static CodeResetQuestion = () => lm({
        "de": "Soll der Code wirklich auf den Ausgangszustand zurückgesetzt werden?",
        "en": "Do you really want to reset the code to its initial state?",
        "fr": "Voulez-vous vraiment rétablir l'état initial du code ?"
    })
    static CodeResetConsequence = () => lm({
        "de": "Alle von Dir gemachten Änderungen werden damit verworfen.",
        "en": "All your changes will be discarded.",
        "fr": "Toutes vos modifications seront perdues."
    })
    static DatabaseResetQuestion = () => lm({
        "de": "Soll die Datenbank wirklich auf den Ausgangszustand zurückgesetzt werden?",
        "en": "Do you really want to reset the database to its initial state?",
        "fr": "Voulez-vous vraiment rétablir l'état initial de la base de données ?"
    })
    static DatabaseResetConsequence = () => lm({
        "de": "Alle bisher ausgeführten Anweisungen (siehe Tab Write History) werden dann rückgängig gemacht.",
        "en": "All statements executed so far (see tab Write History) will be undone.",
        "fr": "Toutes les instructions exécutées jusqu'à présent (voir l'onglet Historique d'écriture) seront annulées."
    })
    static Cancel = () => lm({ "de": "Abbrechen", "en": "Cancel", "fr": "Annuler" })
    static OK = () => lm({ "de": "OK", "en": "OK", "fr": "OK" })

    static About = () => lm({ "de": "Über die Online-IDE ...", "en": "About the Online-IDE ...", "fr": "À propos de l'Online-IDE ..." })
    static LoadDump = () => lm({
        "de": "Datenbank-Dump aus Datei laden",
        "en": "Load database dump from file",
        "fr": "Charger un dump de base de données depuis un fichier"
    })
    static SaveDump = () => lm({
        "de": "Datenbank-Dump in Datei speichern",
        "en": "Save database dump to file",
        "fr": "Enregistrer le dump de la base de données dans un fichier"
    })

}
