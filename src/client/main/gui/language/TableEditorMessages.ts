import { lm } from "../../../../tools/language/LanguageManager";

export class TableEditorMessages {

    /** caption of the tab */
    static EditTables = () => lm({
        "de": "Tabellen bearbeiten",
        "en": "Edit tables",
        "fr": "Modifier les tables"
    })

    /** tooltip of the button in the database tree */
    static EditTable = () => lm({
        "de": "Tabelle bearbeiten",
        "en": "Edit table",
        "fr": "Modifier la table"
    })

    /** button next to the table selection: shows tab Write History, where rollback is possible */
    static RollbackButton = () => lm({
        "de": "Rollback...",
        "en": "Rollback...",
        "fr": "Rollback..."
    })

    /** tooltip of the rollback button while there is nothing to roll back */
    static NothingToRollback = () => lm({
        "de": "Es gibt nichts zum Rollback.",
        "en": "There is nothing to roll back.",
        "fr": "Il n'y a rien à annuler."
    })

    static Table = () => lm({
        "de": "Tabelle:",
        "en": "Table:",
        "fr": "Table :"
    })

    static NoSelection = () => lm({
        "de": "(keine Auswahl)",
        "en": "(no selection)",
        "fr": "(aucune sélection)"
    })

    static InsertRow = () => lm({
        "de": "Datensatz einfügen",
        "en": "Insert record",
        "fr": "Insérer l'enregistrement"
    })

    static DeleteRow = () => lm({
        "de": "Datensatz löschen",
        "en": "Delete record",
        "fr": "Supprimer l'enregistrement"
    })

    static PreviousPage = () => lm({
        "de": "Vorherige Datensätze",
        "en": "Previous records",
        "fr": "Enregistrements précédents"
    })

    static NextPage = () => lm({
        "de": "Weitere Datensätze",
        "en": "Next records",
        "fr": "Enregistrements suivants"
    })

    static ReadOnly = () => lm({
        "de": "Sie haben keine Berechtigung zum Einfügen/Löschen/Ändern von Datensätzen.",
        "en": "You don't have permission to insert, delete or change records.",
        "fr": "Vous n'êtes pas autorisé à insérer, supprimer ou modifier des enregistrements."
    })

    static DatabaseReplaced = () => lm({
        "de": "Die letzte Änderung wurde nicht gespeichert, weil inzwischen eine andere Datenbank geöffnet oder die Datenbank neu geladen wurde.",
        "en": "The last change was not saved because another database was opened or the database was reloaded in the meantime.",
        "fr": "La dernière modification n'a pas été enregistrée, car une autre base de données a été ouverte ou la base de données a été rechargée entre-temps."
    })

    static EnterAtLeastOneValue = () => lm({
        "de": "Bitte geben Sie mindestens einen Wert ein.",
        "en": "Please enter at least one value.",
        "fr": "Veuillez saisir au moins une valeur."
    })

    static ValueRequired = () => lm({
        "de": "Hier muss ein Wert eingegeben werden (not null).",
        "en": "A value is required here (not null).",
        "fr": "Une valeur est requise ici (not null)."
    })

    static IntegerExpected = () => lm({
        "de": "Erwartet wird eine ganze Zahl.",
        "en": "An integer is expected.",
        "fr": "Un nombre entier est attendu."
    })

    static NumberExpected = () => lm({
        "de": "Erwartet wird eine Zahl mit Dezimalpunkt, z.B. 3.14.",
        "en": "A number with a decimal point is expected, e.g. 3.14.",
        "fr": "Un nombre avec un point décimal est attendu, par ex. 3.14."
    })

    static DateExpected = () => lm({
        "de": "Erwartet wird ein gültiges Datum in der Form JJJJ-MM-TT oder TT.MM.JJJJ.",
        "en": "A valid date is expected: YYYY-MM-DD or DD.MM.YYYY.",
        "fr": "Une date valide est attendue : AAAA-MM-JJ ou JJ.MM.AAAA."
    })

    static DateTimeExpected = () => lm({
        "de": "Erwartet wird ein gültiger Zeitpunkt in der Form JJJJ-MM-TT hh:mm:ss oder TT.MM.JJJJ hh:mm:ss.",
        "en": "A valid point in time is expected: YYYY-MM-DD hh:mm:ss or DD.MM.YYYY hh:mm:ss.",
        "fr": "Un instant valide est attendu : AAAA-MM-JJ hh:mm:ss ou JJ.MM.AAAA hh:mm:ss."
    })

    static TimeExpected = () => lm({
        "de": "Erwartet wird eine gültige Uhrzeit in der Form hh:mm:ss.",
        "en": "A valid time is expected: hh:mm:ss.",
        "fr": "Une heure valide est attendue : hh:mm:ss."
    })

    static TextTooLong = (maxLength: number, length: number) => lm({
        "de": `Der Text ist zu lang (${length} Zeichen, erlaubt sind höchstens ${maxLength}).`,
        "en": `The text is too long (${length} characters, at most ${maxLength} are allowed).`,
        "fr": `Le texte est trop long (${length} caractères, ${maxLength} au maximum).`
    })

    static ValueNotAllowed = (allowedValues: string) => lm({
        "de": `Dieser Wert ist nicht erlaubt. Mögliche Werte: ${allowedValues}`,
        "en": `This value is not allowed. Possible values: ${allowedValues}`,
        "fr": `Cette valeur n'est pas autorisée. Valeurs possibles : ${allowedValues}`
    })

    static ForeignKeyFailed = () => lm({
        "de": "Die Änderung verletzt eine Fremdschlüsselbeziehung: Entweder gibt es den referenzierten Datensatz nicht oder der Datensatz wird noch von anderen Datensätzen referenziert.",
        "en": "The change violates a foreign key: either the referenced record doesn't exist or the record is still referenced by other records.",
        "fr": "La modification viole une clé étrangère : soit l'enregistrement référencé n'existe pas, soit l'enregistrement est encore référencé par d'autres."
    })

    static UniqueFailed = (columns: string) => lm({
        "de": `Es gibt schon einen Datensatz mit diesem Wert (${columns}).`,
        "en": `There is already a record with this value (${columns}).`,
        "fr": `Il existe déjà un enregistrement avec cette valeur (${columns}).`
    })

    static NotNullFailed = (columns: string) => lm({
        "de": `Der Wert darf nicht null sein (${columns}).`,
        "en": `The value must not be null (${columns}).`,
        "fr": `La valeur ne doit pas être null (${columns}).`
    })

    static CheckFailed = (constraint: string) => lm({
        "de": `Der Wert ist hier nicht erlaubt. Verletzte Bedingung: ${constraint}`,
        "en": `The value is not allowed here. Violated constraint: ${constraint}`,
        "fr": `La valeur n'est pas autorisée ici. Contrainte violée : ${constraint}`
    })

    static DatabaseError = (message: string) => lm({
        "de": `Die Änderung wurde nicht gespeichert: ${message}`,
        "en": `The change was not saved: ${message}`,
        "fr": `La modification n'a pas été enregistrée : ${message}`
    })

}
