import { lm } from "../../../tools/language/LanguageManager.js";

/**
 * Messages of parser, symbol resolver and translator concerning alter table
 */
export class AlterTableMessages {

    // Parser

    static ActionExpected = (found: string) => lm({
        "de": `Hinter dem Tabellennamen wird rename to, rename column, add column, drop column, alter column, modify column, add/drop constraint oder add/drop/rename index erwartet. Gefunden wurde: ${found}`,
        "en": `Expected rename to, rename column, add column, drop column, alter column, modify column, add/drop constraint or add/drop/rename index after the table name. Found: ${found}`,
        "fr": `Après le nom de la table, rename to, rename column, add column, drop column, alter column, modify column, add/drop constraint ou add/drop/rename index est attendu. Trouvé : ${found}`
    })

    static ColumnIdentifierExpected = (table: string, found: string) => lm({
        "de": `Erwartet wird der Bezeichner einer Spalte der Tabelle ${table}. Gefunden wurde: ${found}`,
        "en": `Expected the name of a column of table ${table}. Found: ${found}`,
        "fr": `Le nom d'une colonne de la table ${table} est attendu. Trouvé : ${found}`
    })

    static NewIdentifierExpected = (found: string) => lm({
        "de": `Erwartet wird der neue Bezeichner. Gefunden wurde: ${found}`,
        "en": `Expected the new name. Found: ${found}`,
        "fr": `Le nouveau nom est attendu. Trouvé : ${found}`
    })

    static ConstraintIdentifierExpected = (found: string) => lm({
        "de": `Erwartet wird der Name eines Constraints oder Index. Gefunden wurde: ${found}`,
        "en": `Expected the name of a constraint or index. Found: ${found}`,
        "fr": `Le nom d'une contrainte ou d'un index est attendu. Trouvé : ${found}`
    })

    static RenameWhat = () => lm({
        "de": "Hinter rename wird to (Tabelle umbenennen), column (Spalte umbenennen) oder index (Index umbenennen) erwartet.",
        "en": "Expected to (rename the table), column (rename a column) or index (rename an index) after rename.",
        "fr": "Après rename, to (renommer la table), column (renommer une colonne) ou index (renommer un index) est attendu."
    })

    static AlterColumnContinuation = (column: string) => lm({
        "de": `Hinter alter column ${column} wird set data type, set default, drop default, set not null, drop not null oder ein Datentyp erwartet.`,
        "en": `Expected set data type, set default, drop default, set not null, drop not null or a data type after alter column ${column}.`,
        "fr": `Après alter column ${column}, set data type, set default, drop default, set not null, drop not null ou un type de données est attendu.`
    })

    static OnlyDatatypeAllowed = () => lm({
        "de": "Hinter set data type bzw. type darf nur der Datentyp stehen. NOT NULL, Default usw. bleiben erhalten. Um die ganze Spaltendefinition zu ersetzen, können Sie modify column verwenden.",
        "en": "Only the data type is allowed after set data type or type. NOT NULL, default etc. are preserved. Use modify column to replace the whole column definition.",
        "fr": "Seul le type de données est autorisé après set data type ou type. NOT NULL, default etc. sont conservés. Utilisez modify column pour remplacer toute la définition de la colonne."
    })

    static ConstraintKindExpected = () => lm({
        "de": "Erwartet wird primary key, foreign key oder unique.",
        "en": "Expected primary key, foreign key or unique.",
        "fr": "primary key, foreign key ou unique est attendu."
    })

    static ChangeColumnNotSupported = () => lm({
        "de": "change column wird nicht unterstützt. Bitte verwenden Sie rename column, um den Bezeichner, und modify column, um die Definition der Spalte zu ändern.",
        "en": "change column is not supported. Please use rename column to change the name and modify column to change the definition of the column.",
        "fr": "change column n'est pas pris en charge. Utilisez rename column pour changer le nom et modify column pour changer la définition de la colonne."
    })

    static CheckNotSupported = () => lm({
        "de": "CHECK-Constraints werden nicht unterstützt.",
        "en": "CHECK constraints are not supported.",
        "fr": "Les contraintes CHECK ne sont pas prises en charge."
    })

    static DefaultFunctionIgnored = (found: string) => lm({
        "de": `Default-Werte, die erst beim Einfügen berechnet werden (${found}), werden nicht unterstützt und daher ignoriert.`,
        "en": `Default values which are calculated on insertion (${found}) are not supported and therefore ignored.`,
        "fr": `Les valeurs par défaut calculées lors de l'insertion (${found}) ne sont pas prises en charge et sont donc ignorées.`
    })

    static DefaultValueExpected = (found: string) => lm({
        "de": `Hinter default wird eine Konstante oder null erwartet. Gefunden wurde: ${found}`,
        "en": `Expected a constant or null after default. Found: ${found}`,
        "fr": `Une constante ou null est attendue après default. Trouvé : ${found}`
    })

    static DefaultDoesntFit = () => lm({
        "de": "Die Konstante hinter 'default' passt nicht zum Datentyp der Spalte.",
        "en": "The constant after 'default' doesn't match the data type of the column.",
        "fr": "La constante après 'default' ne correspond pas au type de données de la colonne."
    })

    // SymbolResolver and AlterTableTranslator

    static OnlyOneAction = () => lm({
        "de": "Je Anweisung ist nur eine Änderung möglich. Bitte teilen Sie die Änderungen auf mehrere alter table-Anweisungen auf.",
        "en": "Only one change per statement is possible. Please use a separate alter table statement for each change.",
        "fr": "Une seule modification par instruction est possible. Utilisez une instruction alter table par modification."
    })

    static TableOptionsNotSupported = () => lm({
        "de": "Tabellenoptionen wie auto_increment = ... werden nicht unterstützt.",
        "en": "Table options like auto_increment = ... are not supported.",
        "fr": "Les options de table comme auto_increment = ... ne sont pas prises en charge."
    })

    static NoValidAction = () => lm({
        "de": "Die alter table-Anweisung ist fehlerhaft.",
        "en": "The alter table statement is erroneous.",
        "fr": "L'instruction alter table est erronée."
    })

    static PlacementNotSupported = () => lm({
        "de": "Die Position einer Spalte (first, after ...) kann nicht festgelegt werden.",
        "en": "The position of a column (first, after ...) can't be specified.",
        "fr": "La position d'une colonne (first, after ...) ne peut pas être définie."
    })

    static CascadeNotSupported = () => lm({
        "de": "cascade wird nicht unterstützt. Bitte löschen Sie abhängige Objekte (Views, Fremdschlüssel, ...) zuerst einzeln.",
        "en": "cascade is not supported. Please delete dependent objects (views, foreign keys, ...) one by one first.",
        "fr": "cascade n'est pas pris en charge. Supprimez d'abord les objets dépendants (vues, clés étrangères, ...) un par un."
    })

    static TableUnknown = (table: string) => lm({
        "de": `Die Tabelle ${table} ist nicht bekannt.`,
        "en": `Table ${table} is unknown.`,
        "fr": `La table ${table} est inconnue.`
    })

    static TableIsView = (table: string) => lm({
        "de": `${table} ist eine View und keine Tabelle. Sie kann nicht mit alter table geändert werden.`,
        "en": `${table} is a view, not a table. It can't be changed with alter table.`,
        "fr": `${table} est une vue et non une table. Elle ne peut pas être modifiée avec alter table.`
    })

    static ColumnUnknown = (table: string, column: string) => lm({
        "de": `Die Tabelle ${table} hat keine Spalte mit dem Bezeichner ${column}.`,
        "en": `Table ${table} has no column named ${column}.`,
        "fr": `La table ${table} n'a pas de colonne nommée ${column}.`
    })

    static ColumnExists = (table: string, column: string) => lm({
        "de": `Die Tabelle ${table} hat schon eine Spalte mit dem Bezeichner ${column}.`,
        "en": `Table ${table} already has a column named ${column}.`,
        "fr": `La table ${table} a déjà une colonne nommée ${column}.`
    })

    static NameExists = (name: string) => lm({
        "de": `Es gibt schon eine Tabelle, eine View oder einen Index mit dem Namen ${name}. (In SQLite gelten Indexnamen für die ganze Datenbank, nicht nur für eine Tabelle.)`,
        "en": `There is already a table, view or index named ${name}. (In SQLite index names are valid for the whole database, not only for one table.)`,
        "fr": `Il existe déjà une table, une vue ou un index nommé ${name}. (Dans SQLite, les noms d'index sont valables pour toute la base de données, pas seulement pour une table.)`
    })

    static ConstraintExists = (name: string) => lm({
        "de": `Es gibt schon einen Constraint mit dem Namen ${name}.`,
        "en": `There is already a constraint named ${name}.`,
        "fr": `Il existe déjà une contrainte nommée ${name}.`
    })

    static ConstraintUnknown = (table: string, name: string, existing: string[]) => lm({
        "de": `Die Tabelle ${table} hat nichts Passendes mit dem Namen ${name}. ` + (existing.length > 0 ? `Vorhanden: ${existing.join(", ")}` : `Es ist auch nichts anderes vorhanden, was gelöscht oder umbenannt werden könnte.`),
        "en": `Table ${table} has nothing suitable named ${name}. ` + (existing.length > 0 ? `Existing: ${existing.join(", ")}` : `There is nothing else which could be dropped or renamed either.`),
        "fr": `La table ${table} n'a rien de correspondant nommé ${name}. ` + (existing.length > 0 ? `Existant : ${existing.join(", ")}` : `Il n'y a rien d'autre à supprimer ou renommer non plus.`)
    })

    static PrimaryKeyExists = (table: string) => lm({
        "de": `Die Tabelle ${table} hat schon einen Primärschlüssel. Sie können ihn mit alter table ${table} drop primary key löschen.`,
        "en": `Table ${table} already has a primary key. You can drop it with alter table ${table} drop primary key.`,
        "fr": `La table ${table} a déjà une clé primaire. Vous pouvez la supprimer avec alter table ${table} drop primary key.`
    })

    static NoPrimaryKey = (table: string) => lm({
        "de": `Die Tabelle ${table} hat keinen Primärschlüssel.`,
        "en": `Table ${table} has no primary key.`,
        "fr": `La table ${table} n'a pas de clé primaire.`
    })

    static PrimaryKeyMustBeNotNull = (column: string) => lm({
        "de": `Die Spalte ${column} gehört zum Primärschlüssel. Primärschlüsselspalten dürfen keine null-Werte zulassen.`,
        "en": `Column ${column} is part of the primary key. Primary key columns must not allow null values.`,
        "fr": `La colonne ${column} fait partie de la clé primaire. Les colonnes de clé primaire ne peuvent pas accepter de valeurs null.`
    })

    static AutoincrementOnlyForPrimaryKey = (column: string) => lm({
        "de": `Autoincrement ist nur möglich, wenn die Spalte ${column} ganzzahlig und alleiniger Primärschlüssel der Tabelle ist.`,
        "en": `Autoincrement is only possible if column ${column} is an integer column and the only column of the primary key.`,
        "fr": `Autoincrement n'est possible que si la colonne ${column} est entière et constitue à elle seule la clé primaire.`
    })

    static ReferencedColumnsNotUnique = (table: string, columns: string[]) => columns.length == 1 ? lm({
        "de": `Die referenzierte Spalte ${table}.${columns[0]} ist weder Primärschlüssel noch eindeutig (unique).`,
        "en": `The referenced column ${table}.${columns[0]} is neither primary key nor unique.`,
        "fr": `La colonne référencée ${table}.${columns[0]} n'est ni clé primaire ni unique.`
    }) : lm({
        "de": `Die referenzierten Spalten ${table}(${columns.join(", ")}) sind zusammen weder Primärschlüssel noch eindeutig (unique).`,
        "en": `The referenced columns ${table}(${columns.join(", ")}) together are neither primary key nor unique.`,
        "fr": `Les colonnes référencées ${table}(${columns.join(", ")}) ne forment ensemble ni une clé primaire ni une clé unique.`
    })

    static ForeignKeyTypesDontMatch = (column: string, type: string, referencedColumn: string, referencedType: string) => lm({
        "de": `Der Datentyp ${type} der Spalte ${column} passt nicht zum Datentyp ${referencedType} der über einen Fremdschlüssel verbundenen Spalte ${referencedColumn}.`,
        "en": `Data type ${type} of column ${column} doesn't match data type ${referencedType} of column ${referencedColumn}, which is connected by a foreign key.`,
        "fr": `Le type ${type} de la colonne ${column} ne correspond pas au type ${referencedType} de la colonne ${referencedColumn}, liée par une clé étrangère.`
    })

    static ModifyLosesAttributes = (column: string, lostAttributes: string[]) => lm({
        "de": `Achtung: Die Spalte ${column} verliert durch diese Anweisung: ${lostAttributes.join(", ")}. Geben Sie es hinter dem Datentyp erneut an oder ändern Sie nur den Datentyp mit alter column ${column} set data type ...`,
        "en": `Caution: With this statement column ${column} loses: ${lostAttributes.join(", ")}. Repeat it after the data type or change only the data type with alter column ${column} set data type ...`,
        "fr": `Attention : avec cette instruction, la colonne ${column} perd : ${lostAttributes.join(", ")}. Répétez-le après le type de données ou modifiez uniquement le type avec alter column ${column} set data type ...`
    })

    // AlterTableTranslator

    static StructureNotSupported = (table: string) => lm({
        "de": `Der Aufbau der Tabelle ${table} wird von der SQL-IDE nicht verstanden. Diese Änderung ist daher nicht möglich.`,
        "en": `The SQL-IDE doesn't understand the structure of table ${table}. Therefore this change is not possible.`,
        "fr": `La SQL-IDE ne comprend pas la structure de la table ${table}. Cette modification n'est donc pas possible.`
    })

    static ValuesDontFit = (column: string, type: string, count: number, examples: string[]) => lm({
        "de": `Die Spalte ${column} kann nicht in ${type} umgewandelt werden: ${count == 1 ? "Ein Wert passt" : count + " Werte passen"} nicht, z.B. ${examples.join(", ")}`,
        "en": `Column ${column} can't be converted to ${type}: ${count == 1 ? "One value doesn't" : count + " values don't"} fit, e.g. ${examples.join(", ")}`,
        "fr": `La colonne ${column} ne peut pas être convertie en ${type} : ${count == 1 ? "une valeur ne convient pas" : count + " valeurs ne conviennent pas"}, p. ex. ${examples.join(", ")}`
    })

    static NullValuesExist = (column: string, count: number) => lm({
        "de": `Die Spalte ${column} enthält ${count == 1 ? "einen null-Wert" : count + " null-Werte"} und kann daher nicht not null bzw. Teil des Primärschlüssels werden.`,
        "en": `Column ${column} contains ${count == 1 ? "a null value" : count + " null values"} and therefore can't become not null or part of the primary key.`,
        "fr": `La colonne ${column} contient ${count == 1 ? "une valeur null" : count + " valeurs null"} et ne peut donc pas devenir not null ni faire partie de la clé primaire.`
    })

    static DuplicatesExist = (columns: string[], examples: string[]) => lm({
        "de": `Die Werte in ${columns.join(", ")} sind nicht eindeutig. Mehrfach vorhanden ist z.B. ${examples.join("; ")}`,
        "en": `The values in ${columns.join(", ")} are not unique. There are duplicates of e.g. ${examples.join("; ")}`,
        "fr": `Les valeurs de ${columns.join(", ")} ne sont pas uniques. Il existe des doublons, p. ex. ${examples.join("; ")}`
    })

    static OrphanCombinationsExist = (columns: string[], referenced: string, count: number, examples: string[]) => lm({
        "de": `Der Fremdschlüssel kann nicht angelegt werden: ${count == 1 ? "Eine Wertekombination" : count + " Wertekombinationen"} der Spalten ${columns.join(", ")} ${count == 1 ? "kommt" : "kommen"} in ${referenced} nicht vor, z.B. ${examples.join("; ")}`,
        "en": `The foreign key can't be created: ${count == 1 ? "One combination" : count + " combinations"} of values of columns ${columns.join(", ")} ${count == 1 ? "doesn't" : "don't"} exist in ${referenced}, e.g. ${examples.join("; ")}`,
        "fr": `La clé étrangère ne peut pas être créée : ${count == 1 ? "une combinaison" : count + " combinaisons"} de valeurs des colonnes ${columns.join(", ")} ${count == 1 ? "n'existe" : "n'existent"} pas dans ${referenced}, p. ex. ${examples.join("; ")}`
    })

    static OrphansExist = (column: string, referenced: string, count: number, examples: string[]) => lm({
        "de": `Der Fremdschlüssel kann nicht angelegt werden: ${count == 1 ? "Ein Wert" : count + " Werte"} der Spalte ${column} ${count == 1 ? "kommt" : "kommen"} in ${referenced} nicht vor, z.B. ${examples.join(", ")}`,
        "en": `The foreign key can't be created: ${count == 1 ? "One value" : count + " values"} of column ${column} ${count == 1 ? "doesn't" : "don't"} exist in ${referenced}, e.g. ${examples.join(", ")}`,
        "fr": `La clé étrangère ne peut pas être créée : ${count == 1 ? "une valeur" : count + " valeurs"} de la colonne ${column} ${count == 1 ? "n'existe" : "n'existent"} pas dans ${referenced}, p. ex. ${examples.join(", ")}`
    })

    static NoImplicitDefault = (column: string, type: string) => lm({
        "de": `Die Tabelle enthält schon Datensätze. Für die neue Spalte ${column} vom Typ ${type} mit not null ist daher ein default-Wert nötig.`,
        "en": `The table already contains records. Therefore the new column ${column} of type ${type} with not null needs a default value.`,
        "fr": `La table contient déjà des enregistrements. La nouvelle colonne ${column} de type ${type} avec not null nécessite donc une valeur par défaut.`
    })

    static LastColumn = (table: string) => lm({
        "de": `Die einzige Spalte einer Tabelle kann nicht gelöscht werden. Mit drop table ${table} können Sie die ganze Tabelle löschen.`,
        "en": `The only column of a table can't be dropped. You can drop the whole table with drop table ${table}.`,
        "fr": `La seule colonne d'une table ne peut pas être supprimée. Vous pouvez supprimer toute la table avec drop table ${table}.`
    })

    static ColumnInUse = (column: string, users: string[]) => lm({
        "de": `Die Spalte ${column} kann nicht gelöscht werden, weil sie noch benutzt wird: ${users.join(", ")}`,
        "en": `Column ${column} can't be dropped because it is still used: ${users.join(", ")}`,
        "fr": `La colonne ${column} ne peut pas être supprimée car elle est encore utilisée : ${users.join(", ")}`
    })

    static KeyInUse = (users: string[]) => lm({
        "de": `Das Löschen ist nicht möglich, weil noch Fremdschlüssel darauf verweisen: ${users.join(", ")}`,
        "en": `Dropping is not possible because foreign keys still refer to it: ${users.join(", ")}`,
        "fr": `La suppression n'est pas possible car des clés étrangères y font encore référence : ${users.join(", ")}`
    })

    static UsedByView = (name: string) => lm({ "de": `View ${name}`, "en": `view ${name}`, "fr": `vue ${name}` })
    static UsedByTrigger = (name: string) => lm({ "de": `Trigger ${name}`, "en": `trigger ${name}`, "fr": `trigger ${name}` })
    static UsedByIndex = (name: string) => lm({ "de": `Index ${name}`, "en": `index ${name}`, "fr": `index ${name}` })
    static UsedByForeignKey = (name: string) => lm({ "de": `Fremdschlüssel ${name}`, "en": `foreign key ${name}`, "fr": `clé étrangère ${name}` })
    static UsedByForeignKeyOfTable = (table: string) => lm({ "de": `Fremdschlüssel der Tabelle ${table}`, "en": `foreign key of table ${table}`, "fr": `clé étrangère de la table ${table}` })
    static UsedByCheck = (name: string) => lm({ "de": `CHECK-Constraint ${name}`, "en": `CHECK constraint ${name}`, "fr": `contrainte CHECK ${name}` })
    static UsedByGeneratedColumn = (name: string) => lm({ "de": `berechnete Spalte ${name}`, "en": `generated column ${name}`, "fr": `colonne calculée ${name}` })

    // Errors reported by SQLite

    static BrokenView = (view: string, error: string) => lm({
        "de": `Die View ${view} ist fehlerhaft (${error}). Solange das so ist, lässt SQLite diese Änderung nicht zu. Bitte löschen Sie zuerst die View mit drop view ${view}.`,
        "en": `View ${view} is erroneous (${error}). As long as this is the case SQLite doesn't allow this change. Please drop the view first with drop view ${view}.`,
        "fr": `La vue ${view} est erronée (${error}). Tant que c'est le cas, SQLite n'autorise pas cette modification. Supprimez d'abord la vue avec drop view ${view}.`
    })

    static UniqueFailed = (columns: string) => lm({
        "de": `Die Änderung ist nicht möglich, weil die Werte in ${columns} danach nicht mehr eindeutig wären.`,
        "en": `The change is not possible because the values in ${columns} would not be unique any more.`,
        "fr": `La modification n'est pas possible car les valeurs de ${columns} ne seraient plus uniques.`
    })

    static NotNullFailed = (columns: string) => lm({
        "de": `Die Änderung ist nicht möglich, weil ${columns} null-Werte enthalten würde.`,
        "en": `The change is not possible because ${columns} would contain null values.`,
        "fr": `La modification n'est pas possible car ${columns} contiendrait des valeurs null.`
    })

    static CheckFailed = (check: string) => lm({
        "de": `Die Änderung ist nicht möglich, weil vorhandene Datensätze diese Bedingung verletzen: ${check}`,
        "en": `The change is not possible because existing records violate this condition: ${check}`,
        "fr": `La modification n'est pas possible car des enregistrements existants violent cette condition : ${check}`
    })

    static ForeignKeyFailed = (childTable: string, parentTable: string) => lm({
        "de": `Die Änderung ist nicht möglich, weil danach ein Fremdschlüssel der Tabelle ${childTable} auf nicht vorhandene Datensätze der Tabelle ${parentTable} verweisen würde.`,
        "en": `The change is not possible because a foreign key of table ${childTable} would refer to records which don't exist in table ${parentTable}.`,
        "fr": `La modification n'est pas possible car une clé étrangère de la table ${childTable} ferait référence à des enregistrements inexistants de la table ${parentTable}.`
    })

    static ForeignKeyMismatch = () => lm({
        "de": "Die Änderung ist nicht möglich, weil danach ein Fremdschlüssel auf eine Spalte verweisen würde, die weder Primärschlüssel noch eindeutig (unique) ist.",
        "en": "The change is not possible because a foreign key would refer to a column which is neither primary key nor unique.",
        "fr": "La modification n'est pas possible car une clé étrangère ferait référence à une colonne qui n'est ni clé primaire ni unique."
    })

    static TableChangedMeanwhile = (table: string) => lm({
        "de": `Die Tabelle ${table} wurde inzwischen von jemand anderem geändert. Bitte führen Sie die Anweisung erneut aus.`,
        "en": `Table ${table} has been changed by someone else in the meantime. Please execute the statement again.`,
        "fr": `La table ${table} a été modifiée entre-temps par quelqu'un d'autre. Veuillez exécuter à nouveau l'instruction.`
    })

}
