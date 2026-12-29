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

}
