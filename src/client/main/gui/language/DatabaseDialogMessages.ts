import { lm } from "../../../../tools/language/LanguageManager";

/** texts of the dialogs "new database" and "database settings" */
export class DatabaseDialogMessages {

    static close = () => lm({ "de": "Schließen", "en": "Close" });
    static cancel = () => lm({ "de": "Abbrechen", "en": "Cancel" });
    static loading = () => lm({ "de": "Lade...", "en": "Loading..." });
    static save = () => lm({ "de": "Speichern", "en": "Save" });
    static name = () => lm({ "de": "Name", "en": "Name" });
    static description = () => lm({ "de": "Beschreibung", "en": "Description" });
    static owner = () => lm({ "de": "Eigentümer/in", "en": "Owner" });
    static properties = () => lm({ "de": "Eigenschaften", "en": "Properties" });
    static nameMissing = () => lm({ "de": "Bitte geben Sie einen Namen ein.", "en": "Please enter a name." });

    // ---------------------------------------------------------------- settings
    static settingsTitle = () => lm({ "de": "Datenbank-Einstellungen", "en": "Database settings" });
    static ownerWithoutWorkspace = () => lm({ "de": "(hat aber keinen mit der Datenbank verbundenen Workspace)", "en": "(but has no workspace connected to the database)" });
    static publishAsTemplate = () => lm({ "de": "Datenbank freigeben als Vorlage für andere Benutzer", "en": "Publish database as template for other users" });
    static publishHint = () => lm({ "de": "Beim erstmaligen Freigeben wird der aktuelle Zustand der Datenbank als Vorlage für andere Benutzer/innen hochgeladen und bereitgestellt. Änderungen, die danach in der Datenbank vorgenommen werden, werden nur dann in die Vorlage integriert, wenn explizit \"Datenbank -> Aktuellen Zustand als Vorlage hochladen\" aufgerufen wird.", "en": "When you publish the database for the first time, its current state is uploaded as template for other users. Later changes of the database only become part of the template if you call \"Datenbank -> Aktuellen Zustand als Vorlage hochladen\"." });
    static accessCodes = () => lm({ "de": "Zugriffscodes für andere Benutzer", "en": "Access codes for other users" });
    static accessCodesHint = () => lm({ "de": "Mit einem dieser Codes können andere Benutzer die Datenbank mitnutzen. Ein neuer Code macht den bisherigen ungültig.", "en": "With one of these codes other users can share the database. A new code invalidates the previous one." });
    static copy = () => lm({ "de": "Kopieren", "en": "Copy" });
    static copied = () => lm({ "de": "Der Code wurde in die Zwischenablage kopiert.", "en": "The code has been copied to the clipboard." });
    static newCode = () => lm({ "de": "Neuen Code generieren", "en": "Generate new code" });

    // ---------------------------------------------------------------- new database
    static newDatabaseTitle = () => lm({ "de": "Neue Datenbank anlegen", "en": "Create new database" });
    static create = () => lm({ "de": "Datenbank anlegen", "en": "Create database" });
    static databaseName = () => lm({ "de": "Name der Datenbank", "en": "Name of the database" });
    static defaultName = () => lm({ "de": "Neue Datenbank", "en": "New database" });
    static emptyDatabase = () => lm({ "de": "Leere Datenbank", "en": "Empty database" });
    static emptyDatabaseMeta = () => lm({ "de": "Ohne Tabellen beginnen", "en": "Start without tables" });
    static emptyDatabaseText = () => lm({ "de": "Erstellt wird eine leere Datenbank.", "en": "An empty database will be created." });
    static fromTemplate = () => lm({ "de": "Von Vorlage kopieren", "en": "Copy from template" });
    static fromTemplateMeta = () => lm({ "de": "Kopie einer vorhandenen Datenbank", "en": "Copy of an existing database" });
    static searchTemplate = () => lm({ "de": "Vorlage suchen...", "en": "Search template..." });
    static templatesOfOthers = () => lm({ "de": "Vorlagen anderer Nutzer", "en": "Templates of other users" });
    static ownDatabases = () => lm({ "de": "Eigene Datenbanken", "en": "Own databases" });
    static noTemplates = () => lm({ "de": "Keine passenden Vorlagen", "en": "No matching templates" });
    static existingDatabase = () => lm({ "de": "Bestehende Datenbank mitnutzen", "en": "Share an existing database" });
    static existingDatabaseMeta = () => lm({ "de": "Mit Zugriffscode", "en": "With an access code" });
    static existingDatabaseText = () => lm({ "de": "Wenn Du die Datenbank einer anderen Nutzerin/eines anderen Nutzers mitnutzen möchtest, brauchst Du einen Zugriffscode von ihr/ihm. Er ist unter Datenbank -> Einstellungen zu finden.", "en": "To share the database of another user you need an access code from them. They find it under Datenbank -> Einstellungen." });
    static accessCode = () => lm({ "de": "Zugriffscode", "en": "Access code" });
    static dumpFile = () => lm({ "de": "Import aus Dumpfile", "en": "Import from dump file" });
    static dumpFileMeta = () => lm({ "de": "SQLite- oder MySQL-Format", "en": "SQLite or MySQL format" });
    static dumpFileText = () => lm({ "de": "Wähle hier die Datei mit dem Datenbank-Dump aus (Endung .sqLite (SQLite-Datenbankdatei), .zip (gepackter MySQL-Dump) oder .sql (MySQL-Dump)).", "en": "Select the file containing the database dump (ending .sqLite (SQLite database file), .zip (zipped MySQL dump) or .sql (MySQL dump))." });
    static dropFile = () => lm({ "de": "Alternativ: Datei in dieses Feld ziehen", "en": "Alternatively: drag a file into this area" });
    static noDump = () => lm({ "de": "In der Datei befindet sich kein Binärdump einer Datenbank.", "en": "The file doesn't contain a database dump." });
    static selectTemplate = () => lm({ "de": "Bitte wählen Sie eine Vorlage aus.", "en": "Please select a template." });
    static invalidCode = () => lm({ "de": "Der Zugriffscode muss das Zeichen T enthalten.", "en": "The access code has to contain the character T." });
    static uploadDumpFirst = () => lm({ "de": "Bitte laden Sie zuerst den Binärdump einer Datenbank hoch.", "en": "Please load a database dump first." });
    static creationFailed = () => lm({ "de": "Fehler beim Erstellen der Datenbank.", "en": "The database could not be created." });

    static error = (message: string) => lm({ "de": `Fehler: ${message}`, "en": `Error: ${message}` });
    static by = (ownerName: string) => lm({ "de": `von ${ownerName}`, "en": `by ${ownerName}` });
    static dumpRead = (filename: string) => lm({
        "de": `Die Datei ${filename} wurde erfolgreich eingelesen. Sie können die Datenbank jetzt anlegen.`,
        "en": `File ${filename} has been read successfully. You can create the database now.`
    });
    static secretKind = (kind: "read" | "write" | "ddl") => {
        switch (kind) {
            case "read": return lm({ "de": "Nur lesen", "en": "Read only" });
            case "write": return lm({ "de": "Lesen und schreiben", "en": "Read and write" });
            default: return lm({ "de": "Lesen, schreiben und Struktur verändern", "en": "Read, write and change structure" });
        }
    }
}
