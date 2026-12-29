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

    static SelectExpected = (found: string) => lm({
        "de": `Erwartet wird eine select-Anweisung. Gefunden wurde: ${found}`,
        "en": `A select statement is expected. Found: ${found}`,
        "fr": `Une instruction select est attendue. Trouvé : ${found}`
    })

    static IdentifierExpected = (found: string) => lm({
        "de": `Erwartet wird ein Bezeichner. Gefunden wurde: ${found}`,
        "en": `An identifier is expected. Found: ${found}`,
        "fr": `Un identificateur est attendu. Trouvé : ${found}`
    })

    static ReservedWord = (word: string) => lm({
        "de": `${word} ist in SQL ein reserviertes Wort. Soll es hier ein Bezeichner sein, dann schreiben Sie ihn in doppelten Anführungszeichen: "${word}"`,
        "en": `${word} is a reserved word in SQL. If it is supposed to be an identifier, write it in double quotes: "${word}"`,
        "fr": `${word} est un mot réservé en SQL. S'il doit s'agir d'un identificateur, écrivez-le entre guillemets doubles : "${word}"`
    })

    static TermExpectedInsteadOfKeyword = (word: string) => lm({
        "de": `Vor ${word} fehlt eine Spalte, ein Wert oder ein Funktionsaufruf.`,
        "en": `A column, a value or a function call is missing before ${word}.`,
        "fr": `Il manque une colonne, une valeur ou un appel de fonction avant ${word}.`
    })

    static NotUnderstood = (found: string) => lm({
        "de": `${found} wird hier nicht erwartet. Die Anweisung wird daher nicht ausgeführt.`,
        "en": `${found} is not expected here. Therefore the statement isn't executed.`,
        "fr": `${found} n'est pas attendu ici. L'instruction n'est donc pas exécutée.`
    })

    static SemicolonMissing = () => lm({
        "de": "Am Ende dieser Anweisung fehlt ein Strichpunkt.",
        "en": "There is a semicolon missing at the end of this statement.",
        "fr": "Il manque un point-virgule à la fin de cette instruction."
    })

    static DeleteWithoutWhere = () => lm({
        "de": "Ohne where-Teil löscht diese Anweisung alle Datensätze der Tabelle.",
        "en": "Without a where part this statement deletes all records of the table.",
        "fr": "Sans clause where, cette instruction supprime tous les enregistrements de la table."
    })

    static UpdateWithoutWhere = () => lm({
        "de": "Ohne where-Teil ändert diese Anweisung alle Datensätze der Tabelle.",
        "en": "Without a where part this statement changes all records of the table.",
        "fr": "Sans clause where, cette instruction modifie tous les enregistrements de la table."
    })

    static RollbackNotSupported = () => lm({
        "de": "Die Anweisung rollback ist nicht möglich, da jede Anweisung sofort dauerhaft gespeichert wird. Ist rollback mit markiert, dann wird keine der markierten Anweisungen ausgeführt.",
        "en": "The statement rollback isn't possible because each statement is stored permanently at once. If rollback is part of the selection, none of the selected statements is executed.",
        "fr": "L'instruction rollback n'est pas possible, car chaque instruction est enregistrée immédiatement et définitivement. Si rollback fait partie de la sélection, aucune des instructions sélectionnées n'est exécutée."
    })

    static LockUnnecessary = () => lm({
        "de": "Das Sperren von Tabellen ist unnötig. Diese Anweisung wird daher überlesen.",
        "en": "Locking tables is unnecessary. Therefore this statement is ignored.",
        "fr": "Le verrouillage des tables est inutile. Cette instruction est donc ignorée."
    })

    static CreateWhat = (found: string) => lm({
        "de": `Nach create wird table, view oder index erwartet. Gefunden wurde: ${found}`,
        "en": `After create, table, view or index is expected. Found: ${found}`,
        "fr": `Après create, table, view ou index est attendu. Trouvé : ${found}`
    })

    static TemporaryNotSupported = () => lm({
        "de": "Temporäre Tabellen und Views werden nicht unterstützt.",
        "en": "Temporary tables and views are not supported.",
        "fr": "Les tables et vues temporaires ne sont pas prises en charge."
    })

    static TriggerNotSupported = (kind: string) => lm({
        "de": `create ${kind} wird nicht unterstützt.`,
        "en": `create ${kind} is not supported.`,
        "fr": `create ${kind} n'est pas pris en charge.`
    })

    static OrReplaceNotSupported = () => lm({
        "de": "'or replace' wird nicht unterstützt. Löschen Sie die View zuerst mit drop view.",
        "en": "'or replace' is not supported. Delete the view first using drop view.",
        "fr": "'or replace' n'est pas pris en charge. Supprimez d'abord la vue avec drop view."
    })

    static OnlyOneTablePerDrop = () => lm({
        "de": "Mit einer drop-Anweisung kann nur eine einzige Tabelle gelöscht werden.",
        "en": "A drop statement can only delete a single table.",
        "fr": "Une instruction drop ne peut supprimer qu'une seule table."
    })

    static ValuesExpected = (found: string) => lm({
        "de": `Erwartet wird values oder eine select-Anweisung. Gefunden wurde: ${found}`,
        "en": `values or a select statement is expected. Found: ${found}`,
        "fr": `values ou une instruction select est attendu. Trouvé : ${found}`
    })

    static DistinctOnlyAfterSelect = () => lm({
        "de": "distinct darf nur direkt nach select stehen, da es sich auf den ganzen Datensatz bezieht.",
        "en": "distinct is only allowed directly after select because it refers to the whole record.",
        "fr": "distinct n'est autorisé que juste après select, car il se rapporte à l'enregistrement entier."
    })

    static OrderByBeforeUnion = (operator: string) => lm({
        "de": `order by und limit beziehen sich auf das Ergebnis von ${operator} und dürfen daher erst nach der letzten select-Anweisung stehen.`,
        "en": `order by and limit refer to the result of ${operator}, so they are only allowed after the last select statement.`,
        "fr": `order by et limit se rapportent au résultat de ${operator} et ne sont donc autorisés qu'après la dernière instruction select.`
    })

    static SetOperatorAllNotSupported = (operator: string) => lm({
        "de": `'${operator} all' wird nicht unterstützt, nur '${operator}'.`,
        "en": `'${operator} all' is not supported, only '${operator}'.`,
        "fr": `'${operator} all' n'est pas pris en charge, seulement '${operator}'.`
    })

    static NaturalJoinWithCondition = () => lm({
        "de": "Nach einem natural join darf weder on noch using stehen.",
        "en": "After a natural join neither on nor using is allowed.",
        "fr": "Après un natural join, ni on ni using ne sont autorisés."
    })

    static UseIsNull = (operator: string) => lm({
        "de": `Schreiben Sie stattdessen: ${operator}`,
        "en": `Write instead: ${operator}`,
        "fr": `Écrivez plutôt : ${operator}`
    })

    static OnlyNullAfterIs = (operator: string, replacement: string) => lm({
        "de": `Nach ${operator} kann nur null, true, false, unknown oder 'distinct from' stehen. Verwenden Sie für andere Vergleiche den Operator ${replacement}`,
        "en": `After ${operator} only null, true, false, unknown or 'distinct from' is possible. For other comparisons use the operator ${replacement}`,
        "fr": `Après ${operator}, seuls null, true, false, unknown ou 'distinct from' sont possibles. Pour d'autres comparaisons, utilisez l'opérateur ${replacement}`
    })

    static QuantifierNotSupported = (quantifier: string) => lm({
        "de": `${quantifier} wird nur in der Form '= any' oder '<> all' unterstützt. Verwenden Sie stattdessen eine Unterabfrage mit min oder max.`,
        "en": `${quantifier} is only supported in the form '= any' or '<> all'. Use a subquery with min or max instead.`,
        "fr": `${quantifier} n'est pris en charge que sous la forme '= any' ou '<> all'. Utilisez plutôt une sous-requête avec min ou max.`
    })

    static InNeedsSubqueryOrList = () => lm({
        "de": "Nach in wird eine Unterabfrage oder eine Liste in Klammern erwartet.",
        "en": "After in a subquery or a list in brackets is expected.",
        "fr": "Après in, une sous-requête ou une liste entre parenthèses est attendue."
    })

    static VariablesNotSupported = (variable: string) => lm({
        "de": `Variablen wie ${variable} werden nicht unterstützt.`,
        "en": `Variables like ${variable} are not supported.`,
        "fr": `Les variables comme ${variable} ne sont pas prises en charge.`
    })

    static ExtractUnitExpected = (found: string) => lm({
        "de": `Erwartet wird year, month, day, hour, minute oder second. Gefunden wurde: ${found}`,
        "en": `year, month, day, hour, minute or second is expected. Found: ${found}`,
        "fr": `year, month, day, hour, minute ou second est attendu. Trouvé : ${found}`
    })

    static RandomNotAllowed = (method: string) => lm({
        "de": `${method} ist in Anweisungen, die Daten verändern, nicht möglich: Sie werden bei jedem Laden der Datenbank erneut ausgeführt und hätten dann jedes Mal ein anderes Ergebnis.`,
        "en": `${method} isn't possible in statements which modify data: they are executed again each time the database is loaded and would have a different result each time.`,
        "fr": `${method} n'est pas possible dans les instructions qui modifient des données : elles sont réexécutées à chaque chargement de la base de données et auraient à chaque fois un résultat différent.`
    })

    static DatatypeUnknown = (type: string) => lm({
        "de": `Den Datentyp ${type} gibt es nicht.`,
        "en": `The data type ${type} doesn't exist.`,
        "fr": `Le type de données ${type} n'existe pas.`
    })

}
