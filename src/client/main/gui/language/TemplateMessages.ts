import { lm } from "../../../../tools/language/LanguageManager";

export class TemplateMessages {

    static editTemplates = () => lm({ "de": "Freigaben bearbeiten...", "en": "Edit publications...", "fr": "Modifier les publications..." });
    static title = () => lm({ "de": "Freigaben bearbeiten", "en": "Edit publications", "fr": "Modifier les publications" });
    static info = () => lm({
        "de": "Unter \"Eigene Freigaben\" sehen Sie nur die Datenbanken, die Sie selbst besitzen. Nutzen Sie eine Datenbank gemeinsam mit Anderen und sind Sie nicht Eigentümer dieser Datenbank, so ist diese nicht aufgeführt.",
        "en": "Under \"Own publications\" you only see databases which you own. If you share a database with others and aren't its owner, it isn't listed.",
        "fr": "Sous \"Mes publications\", vous ne voyez que les bases de données dont vous êtes propriétaire. Si vous utilisez une base de données avec d'autres personnes sans en être propriétaire, elle n'est pas affichée."
    });
    static close = () => lm({ "de": "Schließen", "en": "Close", "fr": "Fermer" });
    static loading = () => lm({ "de": "Lade...", "en": "Loading...", "fr": "Chargement..." });
    static error = (message: string) => lm({ "de": `Fehler: ${message}`, "en": `Error: ${message}`, "fr": `Erreur : ${message}` });

    // ---------------------------------------------------------------- list
    static ownPublications = () => lm({ "de": "Eigene Freigaben", "en": "Own publications", "fr": "Mes publications" });
    static schoolPublicationsOfOthers = () => lm({ "de": "Schulweite Freigaben anderer", "en": "School-wide publications of others", "fr": "Publications des autres pour l'école" });
    static onlyPublished = () => lm({ "de": "nur freigegebene", "en": "only published", "fr": "publiées uniquement" });
    static withoutWorkspace = () => lm({ "de": "Ohne Workspace", "en": "Without workspace", "fr": "Sans espace de travail" });
    static withoutWorkspaceTooltip = () => lm({
        "de": "Freigegebene oder hochgeladene Datenbanken, zu denen Sie keinen Workspace mehr haben",
        "en": "Published or uploaded databases for which you don't have a workspace any more",
        "fr": "Bases de données publiées ou téléversées pour lesquelles vous n'avez plus d'espace de travail"
    });
    static withoutOwner = () => lm({ "de": "Ohne Eigentümer", "en": "Without owner", "fr": "Sans propriétaire" });
    static noDatabaseSelected = () => lm({ "de": "Keine Datenbank ausgewählt", "en": "No database selected", "fr": "Aucune base de données sélectionnée" });
    static noDatabasesYet = () => lm({
        "de": "Noch keine Datenbanken. Legen Sie zuerst eine Datenbank an, dann können Sie sie hier freigeben.",
        "en": "No databases yet. Create a database first, then you can publish it here.",
        "fr": "Pas encore de bases de données. Créez d'abord une base de données, puis vous pourrez la publier ici."
    });
    static nothingPublished = () => lm({ "de": "Sie haben keine Datenbank freigegeben.", "en": "You haven't published any database.", "fr": "Vous n'avez publié aucune base de données." });
    static nothingPublishedByOthers = () => lm({
        "de": "Niemand sonst hat eine Datenbank für die ganze Schule freigegeben.",
        "en": "Nobody else has published a database to the whole school.",
        "fr": "Personne d'autre n'a publié de base de données pour toute l'école."
    });
    static unknownOwner = () => lm({ "de": "Eigentümer/in gelöscht", "en": "Owner deleted", "fr": "Propriétaire supprimé" });
    /** tooltip and legend of the icons in the treeviews */
    static publishedToCaption = (publishedTo: number) => {
        switch (publishedTo) {
            case 1: return lm({ "de": "Für Klasse(n) freigegeben", "en": "Published to class(es)", "fr": "Publiée pour une ou plusieurs classes" });
            case 2: return lm({ "de": "Für die ganze Schule freigegeben", "en": "Published to the whole school", "fr": "Publiée pour toute l'école" });
            case 3: return lm({ "de": "Für alle Schulen freigegeben", "en": "Published to all schools", "fr": "Publiée pour toutes les écoles" });
            default: return lm({ "de": "Nicht freigegeben", "en": "Not published", "fr": "Non publiée" });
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
    static notUploadedYet = (workspace: string) => lm({
        "de": `Diese Datenbank wurde noch nicht als Vorlage hochgeladen. Sobald Sie sie veröffentlichen und speichern, wird ihr aktueller Zustand (Workspace ${workspace}) hochgeladen.`,
        "en": `This database hasn't been uploaded as template yet. As soon as you publish it and save, its current state (workspace ${workspace}) is uploaded.`,
        "fr": `Cette base de données n'a pas encore été téléversée comme modèle. Dès que vous la publiez et enregistrez, son état actuel (espace de travail ${workspace}) est téléversé.`
    });
    static noWorkspace = () => lm({
        "de": "Sie haben keinen Workspace mehr, der diese Datenbank verwendet. Der Inhalt der Vorlage kann daher nicht aktualisiert werden.",
        "en": "You don't have a workspace any more which uses this database, so the template's content can't be updated.",
        "fr": "Vous n'avez plus d'espace de travail utilisant cette base de données. Le contenu du modèle ne peut donc pas être mis à jour."
    });
}
