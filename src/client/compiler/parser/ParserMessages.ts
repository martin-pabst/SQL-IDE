import { lm } from "../../../tools/language/LanguageManager.js";

/**
 * Messages of the parser. See also AlterTableMessages and CreateTableMessages.
 */
export class ParserMessages {

    static TokenExpected = (expected: string, found: string) => lm({
        "de": `Erwartet wird: ${expected} - Gefunden wurde: ${found}`,
        "en": `Expected: ${expected} - Found: ${found}`,
        "fr": `Attendu : ${expected} - Trouvé : ${found}`
    })

    static OneOfTokensExpected = (expected: string, found: string) => lm({
        "de": `Erwartet wird eines der folgenden: ${expected} - Gefunden wurde: ${found}`,
        "en": `Expected one of the following: ${expected} - Found: ${found}`,
        "fr": `L'un des éléments suivants est attendu : ${expected} - Trouvé : ${found}`
    })

    static KeywordExpected = (keywords: string, found: any) => lm({
        "de": `Erwartet wird eines dieser Schlüsselwörter: ${keywords}; Gefunden wurde: ${found}`,
        "en": `Expected one of these keywords: ${keywords}; Found: ${found}`,
        "fr": `L'un de ces mots-clés est attendu : ${keywords} ; Trouvé : ${found}`
    })

    static NotExpectedHere = (found: string) => lm({
        "de": `${found} wird hier nicht erwartet.`,
        "en": `${found} is not expected here.`,
        "fr": `${found} n'est pas attendu ici.`
    })

    static LeftBracketExpected = () => lm({
        "de": "( erwartet.",
        "en": "Expected (.",
        "fr": "( attendu."
    })

    static WholeNumberExpected = (found: any) => lm({
        "de": `Erwartet wird eine ganze Zahl, gefunden wurde: ${found}`,
        "en": `Expected a whole number, found: ${found}`,
        "fr": `Un nombre entier est attendu, trouvé : ${found}`
    })

    // Statements which aren't executed

    static CommitUnnecessary = () => lm({
        "de": "Die Anweisung commit ist unnötig, da jede Anweisung automatisch commited wird.",
        "en": "The statement commit is unnecessary because each statement is committed automatically.",
        "fr": "L'instruction commit est inutile car chaque instruction est validée automatiquement."
    })

    static StartTransactionUnnecessary = () => lm({
        "de": "Die Anweisung 'start transaction' ist unnötig, da jede Anweisung automatisch commited wird.",
        "en": "The statement 'start transaction' is unnecessary because each statement is committed automatically.",
        "fr": "L'instruction 'start transaction' est inutile car chaque instruction est validée automatiquement."
    })

    static SetNotSupported = () => lm({
        "de": "Das SET-Statement wird von SQLite nicht unterstützt. Diese Anweisung wird daher einfach überlesen.",
        "en": "The SET statement is not supported by SQLite, so this statement is simply skipped.",
        "fr": "L'instruction SET n'est pas prise en charge par SQLite. Elle est donc simplement ignorée."
    })

    static UseNotSupported = () => lm({
        "de": "Das USE-Statement wird von SQLite nicht unterstützt. Diese Anweisung wird daher einfach überlesen. Sie können eine andere Datenbank auswählen indem Sie in der Datenbankliste links darauf klicken.",
        "en": "The USE statement is not supported by SQLite, so this statement is simply skipped. You can select another database by clicking it in the list of databases on the left.",
        "fr": "L'instruction USE n'est pas prise en charge par SQLite. Elle est donc simplement ignorée. Vous pouvez choisir une autre base de données en cliquant dessus dans la liste des bases de données à gauche."
    })

    static CreateDatabaseNotSupported = () => lm({
        "de": "Die CREATE-DATABASE-Anweisung wird von der SQLite-Engine nicht unterstützt. Sie können eine neue Datenbank anlegen, indem Sie auf den entsprechenden Button oberhalb der Liste der Datenbanken (linke Seite des Fensters) klicken. Diese Anweisung wird überlesen.",
        "en": "The CREATE DATABASE statement is not supported by the SQLite engine. You can create a new database by clicking the button above the list of databases (left side of the window). This statement is skipped.",
        "fr": "L'instruction CREATE DATABASE n'est pas prise en charge par le moteur SQLite. Vous pouvez créer une nouvelle base de données en cliquant sur le bouton correspondant au-dessus de la liste des bases de données (à gauche de la fenêtre). Cette instruction est ignorée."
    })

    // Tables, columns and keys

    static TableIdentifierExpected = (found: any) => lm({
        "de": `Hier wird der Bezeichner einer Tabelle erwartet. Gefunden wurde: ${found}`,
        "en": `Expected the name of a table. Found: ${found}`,
        "fr": `Le nom d'une table est attendu ici. Trouvé : ${found}`
    })

    static ColumnIdentifierExpected = (found: any) => lm({
        "de": `Der Bezeichner einer Spalte wird erwartet. Gefunden wurde: ${found}`,
        "en": `Expected the name of a column. Found: ${found}`,
        "fr": `Le nom d'une colonne est attendu. Trouvé : ${found}`
    })

    static ColumnToUpdateExpected = (table: string) => lm({
        "de": `Hier wird der Bezeichner derjenigen Spalte der Tabelle ${table} erwartet, deren Wert verändert werden soll.`,
        "en": `Expected the name of the column of table ${table} whose value is to be changed.`,
        "fr": `Le nom de la colonne de la table ${table} dont la valeur doit être modifiée est attendu ici.`
    })

    static ForeignKeyColumnExpected = () => lm({
        "de": "Der Bezeichner der Fremdschlüsselspalte wird erwartet.",
        "en": "Expected the name of the foreign key column.",
        "fr": "Le nom de la colonne de la clé étrangère est attendu."
    })

    static ReferencedTableExpected = () => lm({
        "de": "Der Bezeichner der referenzierten Tabelle wird erwartet.",
        "en": "Expected the name of the referenced table.",
        "fr": "Le nom de la table référencée est attendu."
    })

    static ReferencedColumnExpected = () => lm({
        "de": "Der Bezeichner der referenzierten Spalte wird erwartet.",
        "en": "Expected the name of the referenced column.",
        "fr": "Le nom de la colonne référencée est attendu."
    })

    static NullOrDefaultExpected = () => lm({
        "de": "Nach 'on delete/update set' wird 'null' oder 'default' erwartet.",
        "en": "Expected 'null' or 'default' after 'on delete/update set'.",
        "fr": "'null' ou 'default' est attendu après 'on delete/update set'."
    })

    static ForeignKeyActionExpected = () => lm({
        "de": "Nach 'on delete/update' wird 'cascade', 'set null', 'set default' oder 'no action' erwartet.",
        "en": "Expected 'cascade', 'set null', 'set default' or 'no action' after 'on delete/update'.",
        "fr": "'cascade', 'set null', 'set default' ou 'no action' est attendu après 'on delete/update'."
    })

    static OnlyOnePrimaryKeyDefinition = () => lm({
        "de": "Je Tabelle darf nur ein einziger Primärschlüssel definiert werden.",
        "en": "Only one primary key may be defined per table.",
        "fr": "Une seule clé primaire peut être définie par table."
    })

    static TableHasOnlyOnePrimaryKey = () => lm({
        "de": "Die Tabelle kann nur einen einzigen Primärschlüssel haben.",
        "en": "The table can only have one primary key.",
        "fr": "La table ne peut avoir qu'une seule clé primaire."
    })

    static OnlyOnePrimaryKeyInTable = () => lm({
        "de": "In einer Tabelle darf es nur einen einzigen primary key geben.",
        "en": "There may be only one primary key in a table.",
        "fr": "Il ne peut y avoir qu'une seule primary key dans une table."
    })

    static AutoincrementNeedsPrimaryKey = () => lm({
        "de": "autoincrement gibt es nur bei Primärschlüsseln, d.h. es fehlt wahrscheinlich 'primary key'.",
        "en": "autoincrement is only possible for primary keys, so 'primary key' is probably missing.",
        "fr": "autoincrement n'existe que pour les clés primaires, il manque donc probablement 'primary key'."
    })

    static KeywordOnlyOnce = (keyword: string) => lm({
        "de": `Das Schlüsselwort ${keyword} darf bei der Definition einer Spalte nicht öfters als ein Mal vorkommen.`,
        "en": `The keyword ${keyword} may occur only once in the definition of a column.`,
        "fr": `Le mot-clé ${keyword} ne peut apparaître qu'une seule fois dans la définition d'une colonne.`
    })

    // Data types

    static DatatypeExpected = (found: any) => lm({
        "de": `Erwartet wird ein Datentyp. Gefunden wurde: ${found}`,
        "en": `Expected a data type. Found: ${found}`,
        "fr": `Un type de données est attendu. Trouvé : ${found}`
    })

    static TooManyTypeParameters = (type: string, maxCount: number) => lm({
        "de": `Der Datentyp ${type} hat höchstens ${maxCount} Parameter.`,
        "en": `The data type ${type} has at most ${maxCount} ${maxCount == 1 ? "parameter" : "parameters"}.`,
        "fr": `Le type de données ${type} a au plus ${maxCount} ${maxCount < 2 ? "paramètre" : "paramètres"}.`
    })

    static VarcharNeedsLength = () => lm({
        "de": "Hinter dem Datentyp varchar wird zwingend eine Längenangabe in Klammern erwartet, also z.B. varchar(30)",
        "en": "The data type varchar must be followed by a length in brackets, e.g. varchar(30)",
        "fr": "Le type de données varchar doit être suivi d'une longueur entre parenthèses, par exemple varchar(30)"
    })

    // insert, select and terms

    static ConstantExpected = (found: any) => lm({
        "de": `Erwartet wird eine Konstante oder null. Gefunden wurde: ${found}`,
        "en": `Expected a constant or null. Found: ${found}`,
        "fr": `Une constante ou null est attendu. Trouvé : ${found}`
    })

    static RowWithoutValues = () => lm({
        "de": "Eine Zeile kann nur dann in die Tabelle eingefügt werden, wenn sie mindestens einen Spaltenwert besitzt.",
        "en": "A row can only be inserted into the table if it has at least one column value.",
        "fr": "Une ligne ne peut être insérée dans la table que si elle contient au moins une valeur de colonne."
    })

    static ColumnListMissing = () => lm({
        "de": "Es fehlt die kommaseparierte Liste der gewünschten Spalten.",
        "en": "The comma-separated list of the desired columns is missing.",
        "fr": "Il manque la liste des colonnes souhaitées, séparées par des virgules."
    })

    static TermExpected = (found: any) => lm({
        "de": `Erwartet wird eine Variable, ein Methodenaufruf oder eine Konstante. Gefunden wurde: ${found}`,
        "en": `Expected a variable, a method call or a constant. Found: ${found}`,
        "fr": `Une variable, un appel de méthode ou une constante est attendu. Trouvé : ${found}`
    })

    static AttributeOrMethodExpected = (found: any) => lm({
        "de": `Erwartet wird der Bezeichner eines Attributs oder einer Methode, gefunden wurde: ${found}`,
        "en": `Expected the name of an attribute or method, found: ${found}`,
        "fr": `Le nom d'un attribut ou d'une méthode est attendu, trouvé : ${found}`
    })

}
