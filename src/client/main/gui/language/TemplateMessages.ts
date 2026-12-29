import { lm } from "../../../../tools/language/LanguageManager";

export class TemplateMessages {

    static editTemplates = () => lm({ "de": "Vorlagen bearbeiten...", "en": "Edit templates..." });
    static title = () => lm({ "de": "Vorlagen bearbeiten", "en": "Edit templates" });
    static close = () => lm({ "de": "Schließen", "en": "Close" });
    static loading = () => lm({ "de": "Lade...", "en": "Loading..." });
    static error = (message: string) => lm({ "de": `Fehler: ${message}`, "en": `Error: ${message}` });

    // ---------------------------------------------------------------- list
    static ownTemplates = () => lm({ "de": "Eigene Templates", "en": "Own templates" });
    static otherTemplates = () => lm({ "de": "Andere, schulweit veröffentlichte", "en": "Others, published to the whole school" });
    static filterPlaceholder = () => lm({ "de": "Filtern...", "en": "Filter..." });
    static noTemplatesYet = () => lm({
        "de": "Noch keine Vorlagen. Unter \"Datenbank -> Einstellungen...\" können Sie eine Datenbank als Vorlage freigeben.",
        "en": "No templates yet. You can publish a database as template under \"Datenbank -> Einstellungen...\"."
    });
    static noMatches = () => lm({ "de": "Keine passenden Vorlagen", "en": "No matching templates" });
    static unknownOwner = () => lm({ "de": "Eigentümer/in gelöscht", "en": "Owner deleted" });
    static publishedToCaption = (publishedTo: number) => {
        switch (publishedTo) {
            case 1: return lm({ "de": "Klasse", "en": "class" });
            case 2: return lm({ "de": "Schule", "en": "school" });
            case 3: return lm({ "de": "alle Schulen", "en": "all schools" });
            default: return lm({ "de": "keine Freigabe", "en": "not published" });
        }
    }

    // ---------------------------------------------------------------- properties
    static properties = () => lm({ "de": "Eigenschaften", "en": "Properties" });
    static name = () => lm({ "de": "Name", "en": "Name" });
    static description = () => lm({ "de": "Beschreibung", "en": "Description" });
    static publishedTo = () => lm({ "de": "Veröffentlicht für", "en": "Published to" });
    static publishedToOption = (publishedTo: number, isOwn: boolean) => {
        switch (publishedTo) {
            case 1: return isOwn ? lm({ "de": "Meine Klasse(n)", "en": "My class(es)" }) :
                lm({ "de": "Klasse(n) der Eigentümerin/des Eigentümers", "en": "Class(es) of the owner" });
            case 2: return isOwn ? lm({ "de": "Meine Schule", "en": "My school" }) : lm({ "de": "Ganze Schule", "en": "Whole school" });
            case 3: return lm({ "de": "Alle Schulen", "en": "All schools" });
            default: return lm({ "de": "Keine Freigabe", "en": "Not published" });
        }
    }
    static owner = () => lm({ "de": "Eigentümer/in", "en": "Owner" });
    static save = () => lm({ "de": "Speichern", "en": "Save" });
    static saved = () => lm({ "de": "Gespeichert.", "en": "Saved." });
    static cancel = () => lm({ "de": "Abbrechen", "en": "Cancel" });
    static revokeTitle = () => lm({ "de": "Schulweite Freigabe beenden", "en": "Stop publishing to the whole school" });
    static revokeText = (name: string) => lm({
        "de": `Die Vorlage ${name} wird dann nicht mehr schulweit angeboten und verschwindet aus Ihrer Liste. Bereits erstellte Kopien bleiben erhalten.`,
        "en": `Template ${name} will no longer be offered to the whole school and disappears from your list. Existing copies are kept.`
    });
    static onlyOwnerCanUndo = () => lm({ "de": "Nur die Eigentümerin/der Eigentümer kann das rückgängig machen.", "en": "Only the template's owner can undo this." });
    static cantBeUndone = () => lm({ "de": "Das lässt sich nicht rückgängig machen, weil die Eigentümerin/der Eigentümer gelöscht ist.", "en": "This can't be undone because the owner has been deleted." });
    static revoke = () => lm({ "de": "Freigabe beenden", "en": "Stop publishing" });

    // ---------------------------------------------------------------- content
    static updateContent = () => lm({ "de": "Inhalt aktualisieren", "en": "Update content" });
    static updateContentText = (workspace: string) => lm({
        "de": `Die Vorlage enthält den Stand der Datenbank, der zuletzt hochgeladen wurde. Hier ersetzen Sie ihn durch den aktuellen Zustand der Datenbank (Workspace ${workspace}). Bereits erstellte Kopien der Vorlage ändern sich dadurch nicht.`,
        "en": `The template contains the state of the database which has been uploaded last. Here you replace it by the current state of the database (workspace ${workspace}). Existing copies of the template don't change.`
    });
    static upload = () => lm({ "de": "Aktuellen Zustand hochladen", "en": "Upload current state" });
    static uploading = () => lm({ "de": "Bitte warten, lade Vorlage auf den Server hoch ...", "en": "Please wait, uploading template ..." });
    static uploaded = (name: string) => lm({
        "de": `Der aktuelle Zustand der Datenbank wurde als Inhalt der Vorlage ${name} hochgeladen.`,
        "en": `The current state of the database has been uploaded as content of template ${name}.`
    });
    static noWorkspace = () => lm({
        "de": "Sie haben keinen Workspace mehr, der diese Datenbank verwendet. Der Inhalt der Vorlage kann daher nicht aktualisiert werden.",
        "en": "You don't have a workspace any more which uses this database, so the template's content can't be updated."
    });
}
