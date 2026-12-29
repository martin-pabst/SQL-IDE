import { lm } from "../../../../tools/language/LanguageManager";

/** texts of the dialogs "new database" and "database settings" */
export class DatabaseDialogMessages {

    static close = () => lm({ "de": "Schließen", "en": "Close", "fr": "Fermer" });
    static cancel = () => lm({ "de": "Abbrechen", "en": "Cancel", "fr": "Annuler" });
    static loading = () => lm({ "de": "Lade...", "en": "Loading...", "fr": "Chargement..." });
    static save = () => lm({ "de": "Speichern", "en": "Save", "fr": "Enregistrer" });
    static name = () => lm({ "de": "Name", "en": "Name", "fr": "Nom" });
    static description = () => lm({ "de": "Beschreibung", "en": "Description", "fr": "Description" });
    static owner = () => lm({ "de": "Eigentümer/in", "en": "Owner", "fr": "Propriétaire" });
    static properties = () => lm({ "de": "Eigenschaften", "en": "Properties", "fr": "Propriétés" });
    static nameMissing = () => lm({ "de": "Bitte geben Sie einen Namen ein.", "en": "Please enter a name.", "fr": "Veuillez saisir un nom." });

    // ---------------------------------------------------------------- settings
    static settingsTitle = () => lm({ "de": "Datenbank-Einstellungen", "en": "Database settings", "fr": "Paramètres de la base de données" });
    static ownerWithoutWorkspace = () => lm({ "de": "(hat aber keinen mit der Datenbank verbundenen Workspace)", "en": "(but has no workspace connected to the database)", "fr": "(mais n'a aucun espace de travail lié à la base de données)" });
    static publishAsTemplate = () => lm({ "de": "Datenbank freigeben als Vorlage für andere Benutzer", "en": "Publish database as template for other users", "fr": "Publier la base de données comme modèle pour d'autres utilisateurs" });
    static publishHint = () => lm({ "de": "Beim erstmaligen Freigeben wird der aktuelle Zustand der Datenbank als Vorlage für andere Benutzer/innen hochgeladen und bereitgestellt. Änderungen, die danach in der Datenbank vorgenommen werden, werden nur dann in die Vorlage integriert, wenn explizit \"Datenbank -> Aktuellen Zustand als Vorlage hochladen\" aufgerufen wird.", "en": "When you publish the database for the first time, its current state is uploaded as template for other users. Later changes of the database only become part of the template if you call \"Database -> Upload current state as template\".", "fr": "Lors de la première publication, l'état actuel de la base de données est téléversé et mis à disposition des autres utilisateurs comme modèle. Les modifications ultérieures de la base de données ne sont intégrées au modèle que si vous appelez explicitement \"Base de données -> Téléverser l'état actuel comme modèle\"." });
    static accessCodes = () => lm({ "de": "Zugriffscodes für andere Benutzer", "en": "Access codes for other users", "fr": "Codes d'accès pour d'autres utilisateurs" });
    static accessCodesHint = () => lm({ "de": "Mit einem dieser Codes können andere Benutzer die Datenbank mitnutzen. Ein neuer Code macht den bisherigen ungültig.", "en": "With one of these codes other users can share the database. A new code invalidates the previous one.", "fr": "Avec l'un de ces codes, d'autres utilisateurs peuvent partager la base de données. Un nouveau code rend l'ancien invalide." });
    static copy = () => lm({ "de": "Kopieren", "en": "Copy", "fr": "Copier" });
    static copied = () => lm({ "de": "Der Code wurde in die Zwischenablage kopiert.", "en": "The code has been copied to the clipboard.", "fr": "Le code a été copié dans le presse-papiers." });
    static newCode = () => lm({ "de": "Neuen Code generieren", "en": "Generate new code", "fr": "Générer un nouveau code" });

    // ---------------------------------------------------------------- new database
    static newDatabaseTitle = () => lm({ "de": "Neue Datenbank anlegen", "en": "Create new database", "fr": "Créer une nouvelle base de données" });
    static create = () => lm({ "de": "Datenbank anlegen", "en": "Create database", "fr": "Créer la base de données" });
    static databaseName = () => lm({ "de": "Name der Datenbank", "en": "Name of the database", "fr": "Nom de la base de données" });
    static defaultName = () => lm({ "de": "Neue Datenbank", "en": "New database", "fr": "Nouvelle base de données" });
    static emptyDatabase = () => lm({ "de": "Leere Datenbank", "en": "Empty database", "fr": "Base de données vide" });
    static emptyDatabaseMeta = () => lm({ "de": "Ohne Tabellen beginnen", "en": "Start without tables", "fr": "Commencer sans tables" });
    static emptyDatabaseText = () => lm({ "de": "Erstellt wird eine leere Datenbank.", "en": "An empty database will be created.", "fr": "Une base de données vide sera créée." });
    static fromTemplate = () => lm({ "de": "Von Vorlage kopieren", "en": "Copy from template", "fr": "Copier un modèle" });
    static fromTemplateMeta = () => lm({ "de": "Kopie einer vorhandenen Datenbank", "en": "Copy of an existing database", "fr": "Copie d'une base de données existante" });
    static searchTemplate = () => lm({ "de": "Vorlage suchen...", "en": "Search template...", "fr": "Rechercher un modèle..." });
    static templatesOfOthers = () => lm({ "de": "Vorlagen anderer Nutzer", "en": "Templates of other users", "fr": "Modèles d'autres utilisateurs" });
    static ownDatabases = () => lm({ "de": "Eigene Datenbanken", "en": "Own databases", "fr": "Mes bases de données" });
    static noTemplates = () => lm({ "de": "Keine passenden Vorlagen", "en": "No matching templates", "fr": "Aucun modèle correspondant" });
    static existingDatabase = () => lm({ "de": "Bestehende Datenbank mitnutzen", "en": "Share an existing database", "fr": "Partager une base de données existante" });
    static existingDatabaseMeta = () => lm({ "de": "Mit Zugriffscode", "en": "With an access code", "fr": "Avec un code d'accès" });
    static existingDatabaseText = () => lm({ "de": "Wenn Du die Datenbank einer anderen Nutzerin/eines anderen Nutzers mitnutzen möchtest, brauchst Du einen Zugriffscode von ihr/ihm. Er ist unter Datenbank -> Einstellungen zu finden.", "en": "To share the database of another user you need an access code from them. They find it under Database -> Settings.", "fr": "Pour partager la base de données d'un autre utilisateur, vous avez besoin d'un code d'accès de sa part. Il se trouve sous Base de données -> Paramètres." });
    static accessCode = () => lm({ "de": "Zugriffscode", "en": "Access code", "fr": "Code d'accès" });
    static dumpFile = () => lm({ "de": "Import aus Dumpfile", "en": "Import from dump file", "fr": "Importer un fichier dump" });
    static dumpFileMeta = () => lm({ "de": "SQLite- oder MySQL-Format", "en": "SQLite or MySQL format", "fr": "Format SQLite ou MySQL" });
    static dumpFileText = () => lm({ "de": "Wähle hier die Datei mit dem Datenbank-Dump aus (Endung .sqLite (SQLite-Datenbankdatei), .zip (gepackter MySQL-Dump) oder .sql (MySQL-Dump)).", "en": "Select the file containing the database dump (ending .sqLite (SQLite database file), .zip (zipped MySQL dump) or .sql (MySQL dump)).", "fr": "Choisissez ici le fichier contenant le dump de la base de données (extension .sqLite (fichier de base de données SQLite), .zip (dump MySQL compressé) ou .sql (dump MySQL))." });
    static dropFile = () => lm({ "de": "Alternativ: Datei in dieses Feld ziehen", "en": "Alternatively: drag a file into this area", "fr": "Ou bien : glisser un fichier dans cette zone" });
    static noDump = () => lm({ "de": "In der Datei befindet sich kein Binärdump einer Datenbank.", "en": "The file doesn't contain a database dump.", "fr": "Le fichier ne contient pas de dump binaire d'une base de données." });
    static selectTemplate = () => lm({ "de": "Bitte wählen Sie eine Vorlage aus.", "en": "Please select a template.", "fr": "Veuillez choisir un modèle." });
    static invalidCode = () => lm({ "de": "Der Zugriffscode muss das Zeichen T enthalten.", "en": "The access code has to contain the character T.", "fr": "Le code d'accès doit contenir le caractère T." });
    static uploadDumpFirst = () => lm({ "de": "Bitte laden Sie zuerst den Binärdump einer Datenbank hoch.", "en": "Please load a database dump first.", "fr": "Veuillez d'abord charger le dump binaire d'une base de données." });
    static creationFailed = () => lm({ "de": "Fehler beim Erstellen der Datenbank.", "en": "The database could not be created.", "fr": "Erreur lors de la création de la base de données." });

    static error = (message: string) => lm({ "de": `Fehler: ${message}`, "en": `Error: ${message}`, "fr": `Erreur : ${message}` });
    static by = (ownerName: string) => lm({ "de": `von ${ownerName}`, "en": `by ${ownerName}`, "fr": `de ${ownerName}` });
    static dumpRead = (filename: string) => lm({
        "de": `Die Datei ${filename} wurde erfolgreich eingelesen. Sie können die Datenbank jetzt anlegen.`,
        "en": `File ${filename} has been read successfully. You can create the database now.`,
        "fr": `Le fichier ${filename} a été lu avec succès. Vous pouvez maintenant créer la base de données.`
    });
    static secretKind = (kind: "read" | "write" | "ddl") => {
        switch (kind) {
            case "read": return lm({ "de": "Nur lesen", "en": "Read only", "fr": "Lecture seule" });
            case "write": return lm({ "de": "Lesen und schreiben", "en": "Read and write", "fr": "Lire et écrire" });
            default: return lm({ "de": "Lesen, schreiben und Struktur verändern", "en": "Read, write and change structure", "fr": "Lire, écrire et modifier la structure" });
        }
    }
}
