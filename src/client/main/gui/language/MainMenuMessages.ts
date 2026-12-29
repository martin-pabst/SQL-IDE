import { lm } from "../../../../tools/language/LanguageManager";

export class MainMenuMessages {

    // ---------------------------------------------------------------- file
    static File = () => lm({ "de": "Datei", "en": "File", "fr": "Fichier" })

    static ExportAllDatabases = () => lm({
        "de": "Alle Datenbanken exportieren...",
        "en": "Export all databases...",
        "fr": "Exporter toutes les bases de données...",
    })

    static AllDatabasesFilename = () => lm({ "de": "AlleDatenbanken.zip", "en": "AllDatabases.zip", "fr": "ToutesLesBasesDeDonnees.zip" })

    static AllDatabasesExported = () => lm({
        "de": "Alle Datenbanken wurden erfolgreich exportiert und als Zip-Datei heruntergeladen.",
        "en": "All databases have been exported successfully and downloaded as zip file.",
        "fr": "Toutes les bases de données ont été exportées avec succès et téléchargées dans un fichier zip.",
    })

    static ClassesUserTests = () => lm({
        "de": "Klassen/Benutzer/Prüfungen ...",
        "en": "Classes/Users/Tests ...",
        "fr": "Classes/Utilisateurs/Examens ...",
    })

    static Settings = () => lm({
        "de": "Einstellungen",
        "en": "Settings",
        "fr": "Paramètres",
    })

    static SaveAndExit = () => lm({
        "de": "Speichern und beenden",
        "en": "Save and exit",
        "fr": "Enregistrer et quitter",
    })

    // ---------------------------------------------------------------- edit
    static Edit = () => lm({ "de": "Bearbeiten", "en": "Edit", "fr": "Édition" })
    static Undo = () => lm({ "de": "Rückgängig (Strg + z)", "en": "Undo (Ctrl + z)", "fr": "Annuler (Ctrl + z)" })
    static Redo = () => lm({ "de": "Wiederholen (Strg + y)", "en": "Redo (Ctrl + y)", "fr": "Rétablir (Ctrl + y)" })
    static Copy = () => lm({ "de": "Kopieren (Strg + c)", "en": "Copy (Ctrl + c)", "fr": "Copier (Ctrl + c)" })
    static Cut = () => lm({ "de": "Ausschneiden (Strg + x)", "en": "Cut (Ctrl + x)", "fr": "Couper (Ctrl + x)" })
    static CopyUp = () => lm({ "de": "Nach oben kopieren (Alt + Shift + Pfeil rauf)", "en": "Copy lines up (Alt + Shift + Arrow up)", "fr": "Copier vers le haut (Alt + Maj + Flèche haut)" })
    static CopyDown = () => lm({ "de": "Nach unten kopieren (Alt + Shift + Pfeil runter)", "en": "Copy lines down (Alt + Shift + Arrow down)", "fr": "Copier vers le bas (Alt + Maj + Flèche bas)" })
    static MoveUp = () => lm({ "de": "Nach oben verschieben (Alt + Pfeil rauf)", "en": "Move lines up (Alt + Arrow up)", "fr": "Déplacer vers le haut (Alt + Flèche haut)" })
    static MoveDown = () => lm({ "de": "Nach unten verschieben (Alt + Pfeil runter)", "en": "Move lines down (Alt + Arrow down)", "fr": "Déplacer vers le bas (Alt + Flèche bas)" })
    static Find = () => lm({ "de": "Suchen... (Strg + f)", "en": "Find... (Ctrl + f)", "fr": "Rechercher... (Ctrl + f)" })
    static Replace = () => lm({ "de": "Ersetzen... (Strg + h)", "en": "Replace... (Ctrl + h)", "fr": "Remplacer... (Ctrl + h)" })
    static ToggleComment = () => lm({ "de": "Aus-/Einkommentieren (Strg + #)", "en": "Toggle comment (Ctrl + #)", "fr": "Commenter/décommenter (Ctrl + #)" })
    static FormatDocument = () => lm({ "de": "Dokument formatieren (Alt + Shift + f)", "en": "Format document (Alt + Shift + f)", "fr": "Mettre en forme le document (Alt + Maj + f)" })
    static FindBracket = () => lm({ "de": "Finde zugehörige Klammer (Strg + k)", "en": "Find corresponding bracket (Ctrl + k)", "fr": "Trouver la parenthèse correspondante (Ctrl + k)" })
    static FoldAll = () => lm({ "de": "Alles zusammenfalten", "en": "Fold all", "fr": "Tout replier" })
    static UnfoldAll = () => lm({ "de": "Alles auffalten", "en": "Unfold all", "fr": "Tout déplier" })
    static TriggerSuggest = () => lm({ "de": "Vorschlag auslösen (Strg + Leertaste)", "en": "Trigger suggestion (Ctrl + Space)", "fr": "Afficher les suggestions (Ctrl + Espace)" })
    static ParameterHints = () => lm({ "de": "Parameterhilfe (Strg + Shift + Leertaste)", "en": "Parameter hints (Ctrl + Shift + Space)", "fr": "Aide sur les paramètres (Ctrl + Maj + Espace)" })
    static GotoDefinition = () => lm({ "de": "Gehe zur Definition (Strg + Click)", "en": "Go to definition (Ctrl + Click)", "fr": "Aller à la définition (Ctrl + Clic)" })

    // ---------------------------------------------------------------- view
    static View = () => lm({ "de": "Ansicht", "en": "View", "fr": "Affichage" })
    static Theme = () => lm({ "de": "Theme", "en": "Theme", "fr": "Thème" })
    static ThemeDark = () => lm({ "de": "Dark", "en": "Dark", "fr": "Sombre" })
    static ThemeLight = () => lm({ "de": "Light", "en": "Light", "fr": "Clair" })
    static HighContrast = () => lm({ "de": "Hoher Kontrast im Editor ein/aus", "en": "High contrast in editor on/off", "fr": "Contraste élevé dans l'éditeur activé/désactivé" })
    static ZoomNormal = () => lm({ "de": "Zoom normal", "en": "Normal zoom", "fr": "Zoom normal" })

    // ---------------------------------------------------------------- database
    static Database = () => lm({ "de": "Datenbank", "en": "Database", "fr": "Base de données" })
    static NewDatabase = () => lm({ "de": "Neue Datenbank anlegen...", "en": "Create new database...", "fr": "Créer une nouvelle base de données..." })
    static DatabaseSettings = () => lm({ "de": "Einstellungen...", "en": "Settings...", "fr": "Paramètres..." })
    static ExportBinaryDump = () => lm({ "de": "Export als Binärdump (.sqLite-File)...", "en": "Export as binary dump (.sqLite file)...", "fr": "Exporter en dump binaire (fichier .sqLite)..." })
    static UploadAsTemplate = () => lm({ "de": "Aktuellen Zustand als Vorlage hochladen...", "en": "Upload current state as template...", "fr": "Téléverser l'état actuel comme modèle..." })

    static NoWorkspaceSelected = () => lm({
        "de": "Es ist kein Workspace ausgewählt.",
        "en": "No workspace is selected.",
        "fr": "Aucun espace de travail n'est sélectionné.",
    })

    static DatabaseBelongsToOtherUser = () => lm({
        "de": "Die Datenbank gehört einer anderen Benutzerin/einem anderen Benutzer. Sie kann daher nicht als Vorlage hochgeladen werden.",
        "en": "The database belongs to another user, so it can't be uploaded as template.",
        "fr": "La base de données appartient à un autre utilisateur. Elle ne peut donc pas être téléversée comme modèle.",
    })

    static DatabaseNotPublished = () => lm({
        "de": "Die Datenbank ist noch nicht für andere Benutzer/innen veröffentlicht, daher kann sie nicht als Vorlage hochgeladen werden. \nDie Möglichkeit zum Veröffentlichen finden Sie unter Datenbank->Einstellungen.",
        "en": "The database isn't published to other users yet, so it can't be uploaded as template. \nYou can publish it under Database->Settings.",
        "fr": "La base de données n'est pas encore publiée pour d'autres utilisateurs, elle ne peut donc pas être téléversée comme modèle. \nVous pouvez la publier sous Base de données->Paramètres.",
    })

    static TemplateUploaded = () => lm({
        "de": "Der aktuelle Zustand der Datenbank wurde erfolgreich als Vorlage hochgeladen.",
        "en": "The current state of the database has been uploaded as template successfully.",
        "fr": "L'état actuel de la base de données a été téléversé avec succès comme modèle.",
    })

    // ---------------------------------------------------------------- help
    static Help = () => lm({ "de": "Hilfe", "en": "Help", "fr": "Aide" })
    static ChangePassword = () => lm({ "de": "Passwort ändern...", "en": "Change password...", "fr": "Changer le mot de passe..." })
    static About = () => lm({ "de": "Über die Online-IDE...", "en": "About the Online-IDE...", "fr": "À propos de l'Online-IDE..." })
    static Imprint = () => lm({ "de": "Impressum...", "en": "Legal notice...", "fr": "Mentions légales..." })
    static PrivacyPolicy = () => lm({ "de": "Datenschutzerklärung...", "en": "Privacy policy...", "fr": "Politique de confidentialité..." })
    static Version = () => lm({ "de": "Version", "en": "Version", "fr": "Version" })

}
