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

    // ---------------------------------------------------------------- keys
    static KeyCtrl = () => lm({ "de": "Strg", "en": "Ctrl", "fr": "Ctrl" })
    static KeyEnter = () => lm({ "de": "Enter", "en": "Enter", "fr": "Entrée" })
    static KeyArrowLeft = () => lm({ "de": "Pfeil links", "en": "Arrow left", "fr": "Flèche gauche" })

    // ---------------------------------------------------------------- toolbar
    static ExecuteStatement = () => lm({ "de": "SQL-Statement ausführen", "en": "Execute SQL statement", "fr": "Exécuter l'instruction SQL" })
    static RollbackLastStatement = () => lm({
        "de": "Letztes schreibendes SQL-Statement rückgängig machen",
        "en": "Undo the last writing SQL statement",
        "fr": "Annuler la dernière instruction SQL d'écriture",
    })
    static EditorFullWidth = () => lm({ "de": "Editor auf die volle Breite erweitern", "en": "Expand editor to full width", "fr": "Étendre l'éditeur à toute la largeur" })
    static EditorNormalWidth = () => lm({ "de": "Editor in normaler Breite", "en": "Editor with normal width", "fr": "Éditeur en largeur normale" })
    static PresentationMode = () => lm({ "de": "Präsentationsansicht", "en": "Presentation view", "fr": "Affichage présentation" })
    static MonitorMode = () => lm({ "de": "Monitoransicht", "en": "Monitor view", "fr": "Affichage écran" })

    // ---------------------------------------------------------------- panels on the right and at the bottom
    static EnlargeToWindow = () => lm({ "de": "Auf Fenstergröße vergrößern", "en": "Enlarge to window size", "fr": "Agrandir à la taille de la fenêtre" })
    static BackToNormalSize = () => lm({ "de": "Auf normale Größe zurückführen", "en": "Back to normal size", "fr": "Revenir à la taille normale" })
    static Results = () => lm({ "de": "Ausgabe", "en": "Output", "fr": "Résultat" })
    static Errors = () => lm({ "de": "Fehler", "en": "Errors", "fr": "Erreurs" })
    static NoErrors = () => lm({ "de": "Keine Fehler gefunden :-)", "en": "No errors found :-)", "fr": "Aucune erreur trouvée :-)" })
    static Warning = () => lm({ "de": "Warnung:", "en": "Warning:", "fr": "Avertissement :" })
    static Info = () => lm({ "de": "Info:", "en": "Info:", "fr": "Info :" })
    /** abbreviations in front of the position of an error */
    static LineShort = () => lm({ "de": "Z", "en": "L", "fr": "L" })
    static ColumnShort = () => lm({ "de": "Sp", "en": "Col", "fr": "Col" })

    static StatementNotExecuted = () => lm({ "de": "Diese Anweisung wurde nicht ausgeführt, weil sie einen Fehler enthält:", "en": "This statement wasn't executed because it contains an error:", "fr": "Cette instruction n'a pas été exécutée, car elle contient une erreur :" })

    static WriteHistory = () => lm({ "de": "Write History", "en": "Write History", "fr": "Historique d'écriture" })
    static Rollback = () => lm({ "de": "Rollback", "en": "Rollback", "fr": "Rollback" })
    static CopyToClipboard = () => lm({ "de": "In die Zwischenablage kopieren", "en": "Copy to clipboard", "fr": "Copier dans le presse-papiers" })
    static SureRollback = () => lm({ "de": "Ich bin mir sicher: rollback!", "en": "I'm sure: rollback!", "fr": "Je suis sûr(e) : rollback !" })
    static Cancel = () => lm({ "de": "Abbrechen", "en": "Cancel", "fr": "Annuler" })

}
