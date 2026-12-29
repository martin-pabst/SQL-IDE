import { lm } from "../../../tools/language/LanguageManager.js";

/**
 * Messages of the symbol resolver. See also AlterTableMessages and CreateTableMessages.
 */
export class SymbolResolverMessages {

    // select

    static WhereNotBoolean = () => lm({
        "de": "Das Ergebnis des where-Teils einer select-Anweisung muss vom Typ boolean sein.",
        "en": "The result of the where part of a select statement has to be of type boolean.",
        "fr": "Le résultat de la partie where d'une instruction select doit être de type boolean."
    })

    static UnionColumnCount = () => lm({
        "de": "Die select-Anweisungen links und rechts vom Schlüsselwort 'union' müssen dieselbe Anzahl von Spalten besitzen.",
        "en": "The select statements on the left and on the right of the keyword 'union' must have the same number of columns.",
        "fr": "Les instructions select à gauche et à droite du mot-clé 'union' doivent avoir le même nombre de colonnes."
    })

    static ColumnNotInGroupBy = (column: string) => lm({
        "de": `Die Spalte ${column} ist in der GROUP BY-Klausel nicht enthalten.`,
        "en": `Column ${column} is not contained in the GROUP BY clause.`,
        "fr": `La colonne ${column} n'est pas contenue dans la clause GROUP BY.`
    })

    static ColumnsMustBeInGroupBy = () => lm({
        "de": "Die Spalten der Ergebnistabelle einer select-Anweisung mit Aggregatfunktionen müssen in der GROUP BY-Klausel enthalten sein.",
        "en": "The columns of the result table of a select statement with aggregate functions have to be contained in the GROUP BY clause.",
        "fr": "Les colonnes de la table de résultats d'une instruction select avec des fonctions d'agrégation doivent être contenues dans la clause GROUP BY."
    })

    static SubqueryNeedsOneColumn = () => lm({
        "de": "Die Ergebnistabelle einer Unterabfrage an dieser Stelle muss genau eine Spalte besitzen.",
        "en": "The result table of a subquery at this position must have exactly one column.",
        "fr": "La table de résultats d'une sous-requête à cet endroit doit avoir exactement une colonne."
    })

    // Tables, columns and identifiers

    static TableUnknown = (table: string) => lm({
        "de": `Die Tabelle ${table} ist nicht bekannt.`,
        "en": `Table ${table} is unknown.`,
        "fr": `La table ${table} est inconnue.`
    })

    static TableDoesntExist = (table: string) => lm({
        "de": `Die Tabelle ${table} gibt es nicht.`,
        "en": `Table ${table} doesn't exist.`,
        "fr": `La table ${table} n'existe pas.`
    })

    static TableNotFound = (table: string) => lm({
        "de": `Die Tabelle ${table} kann nicht gefunden werden.`,
        "en": `Table ${table} can't be found.`,
        "fr": `La table ${table} est introuvable.`
    })

    static NotATable = (identifier: string) => lm({
        "de": `${identifier} ist nicht der Name einer Tabelle.`,
        "en": `${identifier} is not the name of a table.`,
        "fr": `${identifier} n'est pas le nom d'une table.`
    })

    static NotAColumnOfTable = (column: string, table: string) => lm({
        "de": `${column} ist kein Bezeichner einer Spalte der Tabelle ${table}.`,
        "en": `${column} is not the name of a column of table ${table}.`,
        "fr": `${column} n'est pas le nom d'une colonne de la table ${table}.`
    })

    static TableHasNoColumn = (table: string, column: string) => lm({
        "de": `Die Tabelle ${table} hat keine Spalte mit dem Bezeichner ${column}.`,
        "en": `Table ${table} has no column named ${column}.`,
        "fr": `La table ${table} n'a pas de colonne nommée ${column}.`
    })

    static TableHasSeveralColumns = (table: string, column: string) => lm({
        "de": `Die Tabelle ${table} hat mehrere Spalten mit dem Bezeichner ${column}.`,
        "en": `Table ${table} has several columns named ${column}.`,
        "fr": `La table ${table} a plusieurs colonnes nommées ${column}.`
    })

    static TableIdentifierAmbiguous = (table: string) => lm({
        "de": `Der Tabellenbezeichner ${table} ist nicht eindeutig.`,
        "en": `The table name ${table} is ambiguous.`,
        "fr": `Le nom de table ${table} est ambigu.`
    })

    static IdentifierUnknown = (identifier: string) => lm({
        "de": `Der Bezeichner ${identifier} ist an dieser Stelle nicht bekannt.`,
        "en": `The identifier ${identifier} is not known at this position.`,
        "fr": `L'identificateur ${identifier} n'est pas connu à cet endroit.`
    })

    static IdentifierAmbiguous = (identifier: string) => lm({
        "de": `Der Bezeichner ${identifier} ist nicht eindeutig.`,
        "en": `The identifier ${identifier} is ambiguous.`,
        "fr": `L'identificateur ${identifier} est ambigu.`
    })

    static IdentifierAmbiguousHere = (identifier: string) => lm({
        "de": `Der Bezeichner ${identifier} ist hier nicht eindeutig.`,
        "en": `The identifier ${identifier} is ambiguous here.`,
        "fr": `L'identificateur ${identifier} est ambigu ici.`
    })

    // create table

    static ColumnIdentifierTwice = (column: string) => lm({
        "de": `Der Spaltenbezeichner ${column} darf in einer Tabelle nur ein einziges Mal verwendet werden`,
        "en": `The column name ${column} may be used only once in a table`,
        "fr": `Le nom de colonne ${column} ne peut être utilisé qu'une seule fois dans une table`
    })

    static ReferencedColumnNotPrimaryKey = (table: string, column: string) => lm({
        "de": `Die referenzierte Spalte ${table}.${column} ist kein Primärschlüssel.`,
        "en": `The referenced column ${table}.${column} is not a primary key.`,
        "fr": `La colonne référencée ${table}.${column} n'est pas une clé primaire.`
    })

    static ForeignKeyTypeMismatch = (type: string, column: string, referencedType: string, referencedTable: string, referencedColumn: string) => lm({
        "de": `Der Datentyp ${type} der Spalte ${column} kann nicht in den Datentyp ${referencedType} der referenzierten Spalte ${referencedTable}.${referencedColumn} umgewandelt werden.`,
        "en": `The data type ${type} of column ${column} can't be converted to the data type ${referencedType} of the referenced column ${referencedTable}.${referencedColumn}.`,
        "fr": `Le type ${type} de la colonne ${column} ne peut pas être converti dans le type ${referencedType} de la colonne référencée ${referencedTable}.${referencedColumn}.`
    })

    // Terms

    static NumberExpected = () => lm({
        "de": "Hier wird eine Zahl erwartet.",
        "en": "A number is expected here.",
        "fr": "Un nombre est attendu ici."
    })

    static BinaryOperatorNotDefined = (operator: string, typeLeft: string, typeRight: string) => lm({
        "de": `Der Operator ${operator} ist für die Datentypen ${typeLeft} und ${typeRight} nicht definiert.`,
        "en": `The operator ${operator} is not defined for the data types ${typeLeft} and ${typeRight}.`,
        "fr": `L'opérateur ${operator} n'est pas défini pour les types de données ${typeLeft} et ${typeRight}.`
    })

    static UnaryOperatorNotDefined = (operator: string, type: string) => lm({
        "de": `Der Operator ${operator} ist für einen Operanden des Datentyps ${type} nicht definiert.`,
        "en": `The operator ${operator} is not defined for an operand of data type ${type}.`,
        "fr": `L'opérateur ${operator} n'est pas défini pour un opérande de type ${type}.`
    })

    static StarNotAllowed = () => lm({
        "de": "Das Zeichen * kann hier nicht verwendet werden.",
        "en": "The character * can't be used here.",
        "fr": "Le caractère * ne peut pas être utilisé ici."
    })

    static ListNotExpected = () => lm({
        "de": "Eine Liste wird hier nicht erwartet.",
        "en": "A list is not expected here.",
        "fr": "Une liste n'est pas attendue ici."
    })

    static ConcatNeedsParameter = () => lm({
        "de": "Die Methode concat benötigt mindestens einen Parameter.",
        "en": "The method concat needs at least one parameter.",
        "fr": "La méthode concat nécessite au moins un paramètre."
    })

    static NoMatchingMethod = (method: string) => lm({
        "de": `Es gibt keine passende Methode mit dem Bezeichner '${method}'.`,
        "en": `There is no matching method named '${method}'.`,
        "fr": `Il n'existe pas de méthode correspondante nommée '${method}'.`
    })

    static SubqueryAfterOperatorNeedsOneColumn = (operator: string) => lm({
        "de": `Wenn rechts vom Operator '${operator}' eine Unterabfrage steht, muss die Ergebnistabelle dieser Unterabfrage genau eine Spalte haben.`,
        "en": `If there is a subquery on the right of the operator '${operator}', its result table must have exactly one column.`,
        "fr": `Si une sous-requête se trouve à droite de l'opérateur '${operator}', sa table de résultats doit avoir exactement une colonne.`
    })

    static SubqueryTypeMismatch = (type: string, expectedType: string) => lm({
        "de": `Der Datentyp der Ergebnisspalte der Unterabfrage ist ${type}. Dieser kann nicht in den Datentyp ${expectedType} umgewandelt werden.`,
        "en": `The data type of the subquery's result column is ${type}. It can't be converted to the data type ${expectedType}.`,
        "fr": `Le type de la colonne de résultats de la sous-requête est ${type}. Il ne peut pas être converti dans le type ${expectedType}.`
    })

    static ListElementTypeMismatch = (element: any, type: string, expectedType: string, operator: string) => lm({
        "de": `Der Datentyp des Listenelements ${element} ist ${type}. Er kann nicht in den Datentyp ${expectedType} des Operanden auf der linken Seite des Operators '${operator}' umgewandelt werden.`,
        "en": `The data type of the list element ${element} is ${type}. It can't be converted to the data type ${expectedType} of the operand on the left side of the operator '${operator}'.`,
        "fr": `Le type de l'élément de liste ${element} est ${type}. Il ne peut pas être converti dans le type ${expectedType} de l'opérande à gauche de l'opérateur '${operator}'.`
    })

    static InNeedsSubqueryOrList = () => lm({
        "de": "Der rechte Operand der Operatoren 'in' und 'not in' muss eine Unterabfrage oder eine Liste sein.",
        "en": "The right operand of the operators 'in' and 'not in' has to be a subquery or a list.",
        "fr": "L'opérande de droite des opérateurs 'in' et 'not in' doit être une sous-requête ou une liste."
    })

    // insert

    static InsertSelectColumnCount = (expected: number, found: number) => lm({
        "de": `Die insert-Anweisung erwartet ${expected} Werte je Datensatz, die select-Anweisung liefert aber ${found}.`,
        "en": `The insert statement expects ${expected} ${expected == 1 ? "value" : "values"} per record, but the select statement returns ${found}.`,
        "fr": `L'instruction insert attend ${expected} ${expected == 1 ? "valeur" : "valeurs"} par enregistrement, mais l'instruction select en renvoie ${found}.`
    })

    static InsertSelectTypeMismatch = (type: string, columnNumber: number, expectedType: string) => lm({
        "de": `Der Datentyp ${type} der ${columnNumber}-ten Spalte des select-Terms kann nicht in den Datentyp ${expectedType} der entsprechenden Spalte der insert-Anweisung umgewandelt werden.`,
        "en": `The data type ${type} of column no. ${columnNumber} of the select term can't be converted to the data type ${expectedType} of the corresponding column of the insert statement.`,
        "fr": `Le type ${type} de la colonne n° ${columnNumber} de l'expression select ne peut pas être converti dans le type ${expectedType} de la colonne correspondante de l'instruction insert.`
    })

    static InsertValueCount = (expected: number, found: number) => lm({
        "de": `Erwartet werden ${expected} Elemente, hier stehen aber ${found} Elemente in der Liste.`,
        "en": `Expected ${expected} ${expected == 1 ? "element" : "elements"}, but there ${found == 1 ? "is" : "are"} ${found} in this list.`,
        "fr": `${expected} ${expected == 1 ? "élément est attendu" : "éléments sont attendus"}, mais la liste en contient ${found}.`
    })

    static ColumnNotNullable = (column: string) => lm({
        "de": `Die Spalte ${column} ist nicht nullable, daher kann null hier nicht eingefügt werden.`,
        "en": `Column ${column} is not nullable, so null can't be inserted here.`,
        "fr": `La colonne ${column} n'accepte pas null, null ne peut donc pas être inséré ici.`
    })

    static ValueTypeMismatch = (value: any, type: string, expectedType: string, column: string) => lm({
        "de": `Der Wert ${value} vom Datentyp ${type} kann nicht in den Datentyp ${expectedType} der Spalte ${column} umgewandelt werden.`,
        "en": `The value ${value} of data type ${type} can't be converted to the data type ${expectedType} of column ${column}.`,
        "fr": `La valeur ${value} de type ${type} ne peut pas être convertie dans le type ${expectedType} de la colonne ${column}.`
    })

    static WrongValueFormat = (value: any, type: string) => lm({
        "de": `'${value}' ist kein ${type}-Wert.`,
        "en": `'${value}' is not a ${type} value.`,
        "fr": `'${value}' n'est pas une valeur de type ${type}.`
    })

    // Hints (html), appended to the messages above

    static DateHint = () => lm({
        "de": "<br><b>Tipp: </b>Datumswerte haben die Form 'yyyy-mm-dd', also z.B. '2022-06-15'.",
        "en": "<br><b>Hint: </b>Date values have the form 'yyyy-mm-dd', e.g. '2022-06-15'.",
        "fr": "<br><b>Astuce : </b>Les dates ont la forme 'yyyy-mm-dd', par exemple '2022-06-15'."
    })

    static TimestampHint = () => lm({
        "de": "<br><b>Tipp: </b>Timestamps haben die Form 'yyyy-mm-dd hh:min:ss', also z.B. '2022-06-15 07:56:22'.",
        "en": "<br><b>Hint: </b>Timestamps have the form 'yyyy-mm-dd hh:min:ss', e.g. '2022-06-15 07:56:22'.",
        "fr": "<br><b>Astuce : </b>Les timestamps ont la forme 'yyyy-mm-dd hh:min:ss', par exemple '2022-06-15 07:56:22'."
    })

    static TimeHint = () => lm({
        "de": "<br><b>Tipp: </b>Time-Werte haben die Form 'hh:min:ss', also z.B. '07:56:22'.",
        "en": "<br><b>Hint: </b>Time values have the form 'hh:min:ss', e.g. '07:56:22'.",
        "fr": "<br><b>Astuce : </b>Les heures ont la forme 'hh:min:ss', par exemple '07:56:22'."
    })

}
