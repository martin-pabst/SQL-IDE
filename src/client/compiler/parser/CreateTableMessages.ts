import { lm } from "../../../tools/language/LanguageManager.js";

export class CreateTableMessages {

    static DatatypeMissing = (column: string) => lm({
        "de": `Die Tabelle kann nicht angelegt werden, weil der Datentyp der Spalte ${column} fehlt oder nicht bekannt ist.`,
        "en": `The table can't be created because the data type of column ${column} is missing or unknown.`,
        "fr": `La table ne peut pas être créée car le type de la colonne ${column} est absent ou inconnu.`
    })

    static ForeignKeyColumnCount = (count: number, referencedCount: number) => lm({
        "de": `Ein Fremdschlüssel muss genauso viele Spalten haben, wie er referenziert (hier: ${count} und ${referencedCount}).`,
        "en": `A foreign key must have as many columns as it references (here: ${count} and ${referencedCount}).`,
        "fr": `Une clé étrangère doit avoir autant de colonnes qu'elle en référence (ici : ${count} et ${referencedCount}).`
    })

    static ReferencedTableHasNoPrimaryKey = (table: string) => lm({
        "de": `Die referenzierte Tabelle ${table} hat keinen Primärschlüssel. Gib daher die referenzierte Spalte an: ${table}(...)`,
        "en": `The referenced table ${table} has no primary key. So please specify the referenced column: ${table}(...)`,
        "fr": `La table référencée ${table} n'a pas de clé primaire. Indique donc la colonne référencée : ${table}(...)`
    })

    /** if the foreign key is defined without referenced columns */
    static PrimaryKeyColumnCount = (table: string, primaryKey: string[], count: number) => lm({
        "de": `Der Primärschlüssel ${table}(${primaryKey.join(", ")}) hat ${primaryKey.length} ${primaryKey.length == 1 ? "Spalte" : "Spalten"}, der Fremdschlüssel aber ${count}.`,
        "en": `The primary key ${table}(${primaryKey.join(", ")}) has ${primaryKey.length} ${primaryKey.length == 1 ? "column" : "columns"} but the foreign key has ${count}.`,
        "fr": `La clé primaire ${table}(${primaryKey.join(", ")}) a ${primaryKey.length} ${primaryKey.length == 1 ? "colonne" : "colonnes"}, mais la clé étrangère en a ${count}.`
    })

    static ReferencedColumnsNotPrimaryKey = (table: string, columns: string[]) => lm({
        "de": `Die referenzierten Spalten ${table}(${columns.join(", ")}) sind zusammen nicht der Primärschlüssel der Tabelle.`,
        "en": `The referenced columns ${table}(${columns.join(", ")}) together aren't the primary key of the table.`,
        "fr": `Les colonnes référencées ${table}(${columns.join(", ")}) ne forment pas ensemble la clé primaire de la table.`
    })

    static ColumnsMissing = () => lm({
        "de": "Eine Tabelle muss mindestens eine Spalte haben.",
        "en": "A table must have at least one column.",
        "fr": "Une table doit avoir au moins une colonne."
    })

    static ColumnsAndSelect = () => lm({
        "de": "Eine Spaltenliste zusammen mit einer select-Anweisung wird nicht unterstützt. Legen Sie die Tabelle zuerst an und füllen Sie sie dann mit insert into ... select ...",
        "en": "A column list together with a select statement is not supported. Create the table first and fill it with insert into ... select ...",
        "fr": "Une liste de colonnes avec une instruction select n'est pas prise en charge. Créez d'abord la table, puis remplissez-la avec insert into ... select ..."
    })

    static GeneratedColumnsNotSupported = () => lm({
        "de": "Berechnete Spalten werden nicht unterstützt. Berechnen Sie den Wert in einer select-Anweisung oder View.",
        "en": "Generated columns are not supported. Calculate the value in a select statement or view.",
        "fr": "Les colonnes calculées ne sont pas prises en charge. Calculez la valeur dans une instruction select ou une vue."
    })

    static UnknownAttribute = (found: string) => lm({
        "de": `${found} ist in einer Spaltendefinition nicht bekannt.`,
        "en": `${found} is unknown in a column definition.`,
        "fr": `${found} est inconnu dans une définition de colonne.`
    })

    static DefaultIsNumber = (value: string) => lm({
        "de": `Der Standardwert einer Zahlenspalte wird ohne Anführungszeichen geschrieben: ${value}`,
        "en": `The default value of a numeric column is written without quotation marks: ${value}`,
        "fr": `La valeur par défaut d'une colonne numérique s'écrit sans guillemets : ${value}`
    })

    static AutoincrementNeedsInteger = (column: string) => lm({
        "de": `Die Spalte ${column} muss einen ganzzahligen Datentyp haben, damit autoincrement möglich ist.`,
        "en": `Column ${column} must have an integer data type to make autoincrement possible.`,
        "fr": `La colonne ${column} doit avoir un type entier pour que autoincrement soit possible.`
    })

    static SubqueryInCheck = () => lm({
        "de": "Unterabfragen sind in einer check-Bedingung nicht möglich.",
        "en": "Subqueries aren't possible in a check condition.",
        "fr": "Les sous-requêtes ne sont pas possibles dans une condition check."
    })

    static ReferencedTableUnknown = (table: string) => lm({
        "de": `Die referenzierte Tabelle ${table} gibt es noch nicht.`,
        "en": `The referenced table ${table} doesn't exist yet.`,
        "fr": `La table référencée ${table} n'existe pas encore.`
    })

}
