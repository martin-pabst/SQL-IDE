import { lm } from "../../../../tools/language/LanguageManager";

export class TemplateMessages {

    static editTemplates = () => lm({ "de": "Vorlagen bearbeiten...", "en": "Edit templates...", "fr": "Modifier les modèles..." });
    static title = () => lm({ "de": "Vorlagen bearbeiten", "en": "Edit templates", "fr": "Modifier les modèles" });
    static close = () => lm({ "de": "Schließen", "en": "Close", "fr": "Fermer" });
    static loading = () => lm({ "de": "Lade...", "en": "Loading...", "fr": "Chargement..." });
    static error = (message: string) => lm({ "de": `Fehler: ${message}`, "en": `Error: ${message}`, "fr": `Erreur : ${message}` });

    // ---------------------------------------------------------------- list
    static ownTemplates = () => lm({ "de": "Eigene Templates", "en": "Own templates", "fr": "Mes modèles" });
    static otherTemplates = () => lm({ "de": "Andere, schulweit veröffentlichte", "en": "Others, published to the whole school", "fr": "Autres, publiés pour toute l'école" });
    static filterPlaceholder = () => lm({ "de": "Filtern...", "en": "Filter...", "fr": "Filtrer..." });
    static noTemplatesYet = () => lm({
        "de": "Noch keine Vorlagen. Unter \"Datenbank -> Einstellungen...\" können Sie eine Datenbank als Vorlage freigeben.",
        "en": "No templates yet. You can publish a database as template under \"Database -> Settings...\".",
        "fr": "Pas encore de modèles. Vous pouvez publier une base de données comme modèle sous \"Base de données -> Paramètres...\"."
    });
    static noMatches = () => lm({ "de": "Keine passenden Vorlagen", "en": "No matching templates", "fr": "Aucun modèle correspondant" });
    static unknownOwner = () => lm({ "de": "Eigentümer/in gelöscht", "en": "Owner deleted", "fr": "Propriétaire supprimé" });
    static publishedToCaption = (publishedTo: number) => {
        switch (publishedTo) {
            case 1: return lm({ "de": "Klasse", "en": "class", "fr": "classe" });
            case 2: return lm({ "de": "Schule", "en": "school", "fr": "école" });
            case 3: return lm({ "de": "alle Schulen", "en": "all schools", "fr": "toutes les écoles" });
            default: return lm({ "de": "keine Freigabe", "en": "not published", "fr": "non publié" });
        }
    }

    // ---------------------------------------------------------------- properties
    static properties = () => lm({ "de": "Eigenschaften", "en": "Properties", "fr": "Propriétés" });
    static name = () => lm({ "de": "Name", "en": "Name", "fr": "Nom" });
    static description = () => lm({ "de": "Beschreibung", "en": "Description", "fr": "Description" });
    static publishedTo = () => lm({ "de": "Veröffentlicht für", "en": "Published to", "fr": "Publié pour" });
    static publishedToOption = (publishedTo: number, isOwn: boolean) => {
        switch (publishedTo) {
            case 1: return isOwn ? lm({ "de": "Meine Klasse(n)", "en": "My class(es)", "fr": "Ma/mes classe(s)" }) :
                lm({ "de": "Klasse(n) der Eigentümerin/des Eigentümers", "en": "Class(es) of the owner", "fr": "Classe(s) du/de la propriétaire" });
            case 2: return isOwn ? lm({ "de": "Meine Schule", "en": "My school", "fr": "Mon école" }) : lm({ "de": "Ganze Schule", "en": "Whole school", "fr": "Toute l'école" });
            case 3: return lm({ "de": "Alle Schulen", "en": "All schools", "fr": "Toutes les écoles" });
            default: return lm({ "de": "Keine Freigabe", "en": "Not published", "fr": "Non publié" });
        }
    }
    static owner = () => lm({ "de": "Eigentümer/in", "en": "Owner", "fr": "Propriétaire" });
    static save = () => lm({ "de": "Speichern", "en": "Save", "fr": "Enregistrer" });
    static saved = () => lm({ "de": "Gespeichert.", "en": "Saved.", "fr": "Enregistré." });
    static cancel = () => lm({ "de": "Abbrechen", "en": "Cancel", "fr": "Annuler" });
    static revokeTitle = () => lm({ "de": "Schulweite Freigabe beenden", "en": "Stop publishing to the whole school", "fr": "Arrêter la publication pour toute l'école" });
    static revokeText = (name: string) => lm({
        "de": `Die Vorlage ${name} wird dann nicht mehr schulweit angeboten und verschwindet aus Ihrer Liste. Bereits erstellte Kopien bleiben erhalten.`,
        "en": `Template ${name} will no longer be offered to the whole school and disappears from your list. Existing copies are kept.`,
        "fr": `Le modèle ${name} ne sera plus proposé à toute l'école et disparaîtra de votre liste. Les copies existantes sont conservées.`
    });
    static onlyOwnerCanUndo = () => lm({ "de": "Nur die Eigentümerin/der Eigentümer kann das rückgängig machen.", "en": "Only the template's owner can undo this.", "fr": "Seul(e) le/la propriétaire peut annuler cette action." });
    static cantBeUndone = () => lm({ "de": "Das lässt sich nicht rückgängig machen, weil die Eigentümerin/der Eigentümer gelöscht ist.", "en": "This can't be undone because the owner has been deleted.", "fr": "Cette action ne peut pas être annulée car le/la propriétaire a été supprimé(e)." });
    static revoke = () => lm({ "de": "Freigabe beenden", "en": "Stop publishing", "fr": "Arrêter la publication" });

    // ---------------------------------------------------------------- content
    static updateContent = () => lm({ "de": "Inhalt aktualisieren", "en": "Update content", "fr": "Mettre à jour le contenu" });
    static updateContentText = (workspace: string) => lm({
        "de": `Die Vorlage enthält den Stand der Datenbank, der zuletzt hochgeladen wurde. Hier ersetzen Sie ihn durch den aktuellen Zustand der Datenbank (Workspace ${workspace}). Bereits erstellte Kopien der Vorlage ändern sich dadurch nicht.`,
        "en": `The template contains the state of the database which has been uploaded last. Here you replace it by the current state of the database (workspace ${workspace}). Existing copies of the template don't change.`,
        "fr": `Le modèle contient le dernier état téléversé de la base de données. Vous pouvez le remplacer ici par l'état actuel de la base de données (espace de travail ${workspace}). Les copies existantes du modèle ne changent pas.`
    });
    static upload = () => lm({ "de": "Aktuellen Zustand hochladen", "en": "Upload current state", "fr": "Téléverser l'état actuel" });
    static uploading = () => lm({ "de": "Bitte warten, lade Vorlage auf den Server hoch ...", "en": "Please wait, uploading template ...", "fr": "Veuillez patienter, téléversement du modèle ..." });
    static uploaded = (name: string) => lm({
        "de": `Der aktuelle Zustand der Datenbank wurde als Inhalt der Vorlage ${name} hochgeladen.`,
        "en": `The current state of the database has been uploaded as content of template ${name}.`,
        "fr": `L'état actuel de la base de données a été téléversé comme contenu du modèle ${name}.`
    });
    static noWorkspace = () => lm({
        "de": "Sie haben keinen Workspace mehr, der diese Datenbank verwendet. Der Inhalt der Vorlage kann daher nicht aktualisiert werden.",
        "en": "You don't have a workspace any more which uses this database, so the template's content can't be updated.",
        "fr": "Vous n'avez plus d'espace de travail utilisant cette base de données. Le contenu du modèle ne peut donc pas être mis à jour."
    });
}
