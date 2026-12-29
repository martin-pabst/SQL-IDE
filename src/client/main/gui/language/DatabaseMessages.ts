import { lm } from "../../../../tools/language/LanguageManager";

/** texts concerning loading, importing, exporting and executing (used by the full IDE and by the embedded version) */
export class DatabaseMessages {

    static initializing = () => lm({
        "de": "Bitte warten, die Datenbank wird initialisiert...",
        "en": "Please wait, initializing database...",
        "fr": "Veuillez patienter, initialisation de la base de données..."
    });
    static fetchingFromServer = () => lm({
        "de": "Bitte warten, hole Datenbank vom Server ...",
        "en": "Please wait, fetching database from server ...",
        "fr": "Veuillez patienter, récupération de la base de données sur le serveur ..."
    });
    static unpackingFromCache = () => lm({ "de": "Datenbank aus Cache wird entpackt...", "en": "Unpacking database from cache...", "fr": "Décompression de la base de données depuis le cache..." });
    static loading = () => lm({ "de": "Datenbank wird geladen...", "en": "Loading database...", "fr": "Chargement de la base de données..." });
    static unpacking = () => lm({ "de": "Datenbank wird entpackt...", "en": "Unpacking database...", "fr": "Décompression de la base de données..." });
    static readingFile = () => lm({ "de": "Lese Datei ein...", "en": "Reading file...", "fr": "Lecture du fichier..." });
    static writingLocalChanges = () => lm({ "de": "Schreibe lokale Datenbankänderungen ...", "en": "Writing local changes to database ...", "fr": "Écriture des modifications locales de la base de données ..." });

    static errorLoading = (error: string) => lm({
        "de": `Fehler beim Laden der Datenbank: ${error}`,
        "en": `Error loading the database: ${error}`,
        "fr": `Erreur lors du chargement de la base de données : ${error}`
    });
    static errorUploading = (error: string) => lm({
        "de": `Fehler beim Hochladen der Datenbank: ${error}`,
        "en": `Error uploading the database: ${error}`,
        "fr": `Erreur lors du téléversement de la base de données : ${error}`
    });
    static errorRetrievingStructure = (error: string) => lm({
        "de": `Fehler beim Ermitteln der Datenbankstruktur: ${error}`,
        "en": `Error retrieving database structure: ${error}`,
        "fr": `Erreur lors de la récupération de la structure de la base de données : ${error}`
    });
    static errorImporting = () => lm({
        "de": "Es ist ein Fehler beim Import aufgetreten.",
        "en": "An error occurred during the import.",
        "fr": "Une erreur s'est produite lors de l'importation."
    });
    static errorsImporting = () => lm({
        "de": "Es sind Fehler beim Import aufgetreten. Ausführliche Fehlermeldungen sehen Sie in der Konsole (F12).",
        "en": "Errors occurred during the import. See the console (F12) for detailed error messages.",
        "fr": "Des erreurs se sont produites lors de l'importation. Les messages d'erreur détaillés se trouvent dans la console (F12)."
    });

    static enterFilename = () => lm({ "de": "Bitte geben Sie den Dateinamen ein", "en": "Please enter the filename", "fr": "Veuillez saisir le nom du fichier" });
    static defaultFilename = () => lm({ "de": "datenbank.sqLite", "en": "database.sqLite", "fr": "base_de_donnees.sqLite" });
    static filenameEmpty = () => lm({
        "de": "Der Dateiname ist leer, daher wird nichts gespeichert.",
        "en": "The filename is empty, so nothing is saved.",
        "fr": "Le nom du fichier est vide, rien n'est donc enregistré."
    });

    static noPermissionToChangeStructure = () => lm({
        "de": "Der Benutzer hat keine Berechtigung zum Ändern der Tabellenstruktur.",
        "en": "The user is not allowed to change the structure of tables.",
        "fr": "L'utilisateur n'est pas autorisé à modifier la structure des tables."
    });
    static noPermissionToWrite = () => lm({
        "de": "Der Benutzer hat keine Berechtigung zum Einfügen/Löschen/Ändern von Datensätzen.",
        "en": "The user is not allowed to insert/delete/change records.",
        "fr": "L'utilisateur n'est pas autorisé à insérer/supprimer/modifier des enregistrements."
    });
    static emptyResult = () => lm({
        "de": "Die Datenbank lieferte eine leere Ergebnistabelle.",
        "en": "The database returned an empty result table.",
        "fr": "La base de données a renvoyé une table de résultats vide."
    });

    // ---------------------------------------------------------------- MySqlImporter
    static importProblems = () => lm({
        "de": "Einige Teile der Datei konnten nicht übernommen werden:",
        "en": "Some parts of the file couldn't be imported:",
        "fr": "Certaines parties du fichier n'ont pas pu être importées :"
    });
    static importMoreProblems = (count: number) => lm({
        "de": `... und ${count} weitere (siehe Konsole des Browsers)`,
        "en": `... and ${count} more (see the browser's console)`,
        "fr": `... et ${count} autres (voir la console du navigateur)`
    });
    static importTriggersOmitted = () => lm({
        "de": "Trigger, Prozeduren und Funktionen werden nicht unterstützt.",
        "en": "Triggers, procedures and functions are not supported.",
        "fr": "Les déclencheurs, procédures et fonctions ne sont pas pris en charge."
    });
    static importAlterTableOmitted = (table: string, action: string) => lm({
        "de": `alter table ${table}: Die Änderung ${action} wurde nicht übernommen.`,
        "en": `alter table ${table}: The change ${action} wasn't imported.`,
        "fr": `alter table ${table} : la modification ${action} n'a pas été importée.`
    });

    // ---------------------------------------------------------------- DatabaseExplorer
    /** @param size with html entity &nbsp; */
    static recordCount = (size: number) => lm({
        "de": `${size}&nbsp;${size == 1 ? "Datensatz" : "Datensätze"}`,
        "en": `${size}&nbsp;${size == 1 ? "record" : "records"}`,
        "fr": `${size}&nbsp;${size == 1 ? "enregistrement" : "enregistrements"}`
    });
    static view = () => lm({ "de": "View", "en": "view", "fr": "vue" });
    static showTable = () => lm({ "de": "Tabelle anzeigen", "en": "Show table", "fr": "Afficher la table" });
    static csvExport = () => lm({ "de": "CSV-Export", "en": "CSV export", "fr": "Exportation CSV" });
    static dropTable = () => lm({ "de": "Tabelle löschen (drop table)", "en": "Delete table (drop table)", "fr": "Supprimer la table (drop table)" });
    static cancel = () => lm({ "de": "Abbrechen", "en": "Cancel", "fr": "Annuler" });

}
