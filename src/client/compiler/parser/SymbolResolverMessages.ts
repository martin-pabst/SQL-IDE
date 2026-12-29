import { lm } from "../../../tools/language/LanguageManager.js";

/**
 * Messages of the symbol resolver. See also AlterTableMessages and CreateTableMessages.
 */
export class SymbolResolverMessages {

    // select

    static ConditionNotBoolean = (clause: string, type: string) => lm({
        "de": `Nach ${clause} wird eine Bedingung erwartet, die wahr oder falsch sein kann. Dieser Term hat aber den Datentyp ${type}.`,
        "en": `After ${clause} a condition is expected which can be true or false. But this term has the data type ${type}.`,
        "fr": `Après ${clause}, une condition pouvant être vraie ou fausse est attendue. Or cette expression est de type ${type}.`
    })

    static UnionColumnCount = (operator: string) => lm({
        "de": `Die select-Anweisungen vor und nach ${operator} müssen dieselbe Anzahl von Spalten besitzen.`,
        "en": `The select statements before and after ${operator} must have the same number of columns.`,
        "fr": `Les instructions select avant et après ${operator} doivent avoir le même nombre de colonnes.`
    })

    static OrderByNeedsResultColumn = () => lm({
        "de": "Nach union, intersect und except kann nur nach Spalten der Ergebnistabelle sortiert werden.",
        "en": "After union, intersect and except it's only possible to sort by columns of the result table.",
        "fr": "Après union, intersect et except, on ne peut trier que selon les colonnes de la table de résultats."
    })

    static ColumnNumberUnknown = (column: number, count: number) => lm({
        "de": `Es gibt keine Ergebnisspalte mit der Nummer ${column}. Die Ergebnistabelle hat ${count} Spalte(n).`,
        "en": `There is no result column with the number ${column}. The result table has ${count} column(s).`,
        "fr": `Il n'y a pas de colonne de résultat portant le numéro ${column}. La table de résultats a ${count} colonne(s).`
    })

    static HavingWithoutGroupBy = () => lm({
        "de": "having wählt Gruppen aus und benötigt daher group by oder eine Aggregatfunktion. Verwenden Sie where, um einzelne Datensätze auszuwählen.",
        "en": "having selects groups, so it needs group by or an aggregate function. Use where to select single records.",
        "fr": "having sélectionne des groupes et nécessite donc group by ou une fonction d'agrégation. Utilisez where pour sélectionner des enregistrements individuels."
    })

    static AggregateNotAllowed = (method: string, clause: string) => lm({
        "de": `Die Funktion ${method} kann bei ${clause} nicht verwendet werden, weil sie mehrere Datensätze zusammenfasst. Bedingungen für Gruppen stehen nach having.`,
        "en": `The function ${method} can't be used in ${clause} because it combines several records. Conditions for groups are written after having.`,
        "fr": `La fonction ${method} ne peut pas être utilisée dans ${clause}, car elle regroupe plusieurs enregistrements. Les conditions sur les groupes s'écrivent après having.`
    })

    static StarWithoutFrom = () => lm({
        "de": "Zum Zeichen * fehlt der from-Teil mit den Tabellen.",
        "en": "The character * needs a from part with tables.",
        "fr": "Le caractère * nécessite une partie from avec des tables."
    })

    static NamedColumnCount = (name: string, expected: number, found: number) => lm({
        "de": `Für ${name} sind ${expected} Spaltenbezeichner angegeben, die select-Anweisung liefert aber ${found} Spalte(n).`,
        "en": `There are ${expected} column names given for ${name}, but the select statement returns ${found} column(s).`,
        "fr": `${expected} noms de colonnes sont indiqués pour ${name}, mais l'instruction select renvoie ${found} colonne(s).`
    })

    static UsingColumnUnknown = (column: string) => lm({
        "de": `Die Spalte ${column} nach using muss in beiden Tabellen vorkommen.`,
        "en": `The column ${column} after using has to exist in both tables.`,
        "fr": `La colonne ${column} après using doit exister dans les deux tables.`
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

    static UseDropView = (view: string) => lm({
        "de": `${view} ist eine View. Löschen Sie sie mit drop view.`,
        "en": `${view} is a view. Delete it using drop view.`,
        "fr": `${view} est une vue. Supprimez-la avec drop view.`
    })

    static UseDropTable = (table: string) => lm({
        "de": `${table} ist eine Tabelle. Löschen Sie sie mit drop table.`,
        "en": `${table} is a table. Delete it using drop table.`,
        "fr": `${table} est une table. Supprimez-la avec drop table.`
    })

    static ViewIsReadOnly = (view: string) => lm({
        "de": `${view} ist eine View. Datensätze lassen sich nur in den Tabellen ändern, aus denen sie gebildet wird.`,
        "en": `${view} is a view. Records can only be changed in the tables it is made of.`,
        "fr": `${view} est une vue. Les enregistrements ne peuvent être modifiés que dans les tables dont elle est issue.`
    })

    static IndexUnknown = (index: string) => lm({
        "de": `Einen Index mit dem Bezeichner ${index} gibt es nicht.`,
        "en": `There is no index named ${index}.`,
        "fr": `Il n'existe pas d'index nommé ${index}.`
    })

    static IndexExists = (index: string) => lm({
        "de": `Einen Index mit dem Bezeichner ${index} gibt es bereits.`,
        "en": `There is already an index named ${index}.`,
        "fr": `Il existe déjà un index nommé ${index}.`
    })

    static NameExists = (name: string, isView: boolean) => lm({
        "de": `${isView ? "Eine View" : "Eine Tabelle"} mit dem Bezeichner ${name} gibt es bereits.`,
        "en": `There is already a ${isView ? "view" : "table"} named ${name}.`,
        "fr": `Il existe déjà une ${isView ? "vue" : "table"} nommée ${name}.`
    })

    static SingleQuotesHint = (text: string) => lm({
        "de": `<br><b>Tipp: </b>Texte stehen in einfachen Anführungszeichen: '${text}'`,
        "en": `<br><b>Hint: </b>Texts are written in single quotes: '${text}'`,
        "fr": `<br><b>Astuce : </b>Les textes s'écrivent entre apostrophes : '${text}'`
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

    static MethodUnknown = (method: string) => lm({
        "de": `Die Funktion ${method} ist nicht bekannt.`,
        "en": `The function ${method} is unknown.`,
        "fr": `La fonction ${method} est inconnue.`
    })

    static WrongParameterCount = (method: string, count: number, signatures: string[]) => lm({
        "de": `Die Funktion ${method} kann nicht mit ${count} Parameter(n) aufgerufen werden. Möglich ist: ${signatures.join("; ")}`,
        "en": `The function ${method} can't be called with ${count} parameter(s). Possible: ${signatures.join("; ")}`,
        "fr": `La fonction ${method} ne peut pas être appelée avec ${count} paramètre(s). Possible : ${signatures.join("; ")}`
    })

    static NoMatchingMethod = (method: string, types: string[], signatures: string[]) => lm({
        "de": `Es gibt keine passende Methode ${method}(${types.join(", ")}). Möglich ist: ${signatures.join("; ")}`,
        "en": `There is no matching method ${method}(${types.join(", ")}). Possible: ${signatures.join("; ")}`,
        "fr": `Il n'existe pas de méthode correspondante ${method}(${types.join(", ")}). Possible : ${signatures.join("; ")}`
    })

    static OverMissing = (method: string) => lm({
        "de": `${method} ist eine Fensterfunktion und benötigt daher over: ${method}(...) over (order by ...)`,
        "en": `${method} is a window function, so it needs over: ${method}(...) over (order by ...)`,
        "fr": `${method} est une fonction de fenêtrage et nécessite donc over : ${method}(...) over (order by ...)`
    })

    static OnlyForAggregates = (method: string, keyword: string) => lm({
        "de": `${keyword} ist bei der Funktion ${method} nicht möglich, sondern nur bei Aggregatfunktionen wie count oder sum.`,
        "en": `${keyword} isn't possible with the function ${method} but only with aggregate functions like count or sum.`,
        "fr": `${keyword} n'est pas possible avec la fonction ${method}, mais seulement avec des fonctions d'agrégation comme count ou sum.`
    })

    static NestedAggregates = (method: string) => lm({
        "de": `Innerhalb der Aggregatfunktion ${method} kann keine weitere Aggregatfunktion stehen. Verwenden Sie dafür eine Unterabfrage.`,
        "en": `The aggregate function ${method} can't contain another aggregate function. Use a subquery instead.`,
        "fr": `La fonction d'agrégation ${method} ne peut pas contenir une autre fonction d'agrégation. Utilisez plutôt une sous-requête.`
    })

    static ComparisonWithNull = (replacement: string) => lm({
        "de": `Ein Vergleich mit null ist nie wahr. Verwenden Sie stattdessen: ${replacement}`,
        "en": `A comparison with null is never true. Use this instead: ${replacement}`,
        "fr": `Une comparaison avec null n'est jamais vraie. Utilisez plutôt : ${replacement}`
    })

    static NotInWithNull = () => lm({
        "de": "Enthält die Liste null, dann ist 'not in' nie wahr.",
        "en": "If the list contains null, 'not in' is never true.",
        "fr": "Si la liste contient null, 'not in' n'est jamais vrai."
    })

    static RowLengthsDiffer = (left: number, right: number) => lm({
        "de": `Es werden ${left} Spalte(n) mit ${right} Spalte(n) verglichen.`,
        "en": `${left} column(s) are compared to ${right} column(s).`,
        "fr": `${left} colonne(s) sont comparées à ${right} colonne(s).`
    })

    static CaseTypesDiffer = (type1: string, type2: string) => lm({
        "de": `Die Ergebnisse eines case-Terms sollten denselben Datentyp haben (hier: ${type1} und ${type2}).`,
        "en": `The results of a case term should have the same data type (here: ${type1} and ${type2}).`,
        "fr": `Les résultats d'une expression case devraient avoir le même type (ici : ${type1} et ${type2}).`
    })

    static ListNotExpected = () => lm({
        "de": "Eine Liste wird hier nicht erwartet.",
        "en": "A list is not expected here.",
        "fr": "Une liste n'est pas attendue ici."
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

    static AssignmentTypeMismatch = (type: string, expectedType: string, column: string) => lm({
        "de": `Ein Wert vom Datentyp ${type} passt nicht zum Datentyp ${expectedType} der Spalte ${column}.`,
        "en": `A value of data type ${type} doesn't match the data type ${expectedType} of column ${column}.`,
        "fr": `Une valeur de type ${type} ne correspond pas au type ${expectedType} de la colonne ${column}.`
    })

    static ColumnNeedsValue = (column: string) => lm({
        "de": `Die Spalte ${column} benötigt einen Wert, da sie nicht null sein darf und keinen Standardwert hat.`,
        "en": `Column ${column} needs a value because it must not be null and has no default value.`,
        "fr": `La colonne ${column} nécessite une valeur, car elle ne peut pas être null et n'a pas de valeur par défaut.`
    })

    static ColumnTwice = (column: string) => lm({
        "de": `Die Spalte ${column} kommt hier mehrmals vor.`,
        "en": `Column ${column} occurs several times here.`,
        "fr": `La colonne ${column} apparaît plusieurs fois ici.`
    })

    static EnumValueUnknown = (value: string, type: string) => lm({
        "de": `${value} ist kein Wert des Datentyps ${type}.`,
        "en": `${value} isn't a value of the data type ${type}.`,
        "fr": `${value} n'est pas une valeur du type ${type}.`
    })

    static TextTooLong = (column: string, maxLength: number, length: number) => lm({
        "de": `Die Spalte ${column} kann höchstens ${maxLength} Zeichen aufnehmen, dieser Text hat aber ${length}.`,
        "en": `Column ${column} can store at most ${maxLength} characters, but this text has ${length}.`,
        "fr": `La colonne ${column} peut contenir au plus ${maxLength} caractères, mais ce texte en a ${length}.`
    })

    static IntegerExpected = (value: string, column: string) => lm({
        "de": `Die Spalte ${column} kann nur ganze Zahlen aufnehmen, ${value} ist keine.`,
        "en": `Column ${column} can only store whole numbers, ${value} isn't one.`,
        "fr": `La colonne ${column} ne peut contenir que des nombres entiers, ${value} n'en est pas un.`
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
