import { lm } from "../../../../tools/language/LanguageManager";

/** texts of the editor: actions, completion items and hover texts */
export class EditorMessages {

    // ---------------------------------------------------------------- actions
    static findBracket = () => lm({ "de": "Finde korrespondierende Klammer", "en": "Find corresponding bracket", "fr": "Trouver la parenthèse correspondante" });
    static executeStatement = () => lm({ "de": "SQL-Anweisung ausführen", "en": "Execute SQL statement", "fr": "Exécuter l'instruction SQL" });

    // ---------------------------------------------------------------- completion items
    static table = (table: string) => lm({ "de": `Tabelle ${table}`, "en": `Table ${table}`, "fr": `Table ${table}` });
    static columnOfTable = (column: string, table: string) => lm({
        "de": `Spalte ${column} der Tabelle ${table}`,
        "en": `Column ${column} of table ${table}`,
        "fr": `Colonne ${column} de la table ${table}`
    });

    static deleteLabel = () => lm({ "de": "delete from <Tabelle> where <Bedingung>", "en": "delete from <table> where <condition>", "fr": "delete from <table> where <condition>" });
    static deleteDetail = () => lm({ "de": "Anweisung zum Löschen von Datensätzen", "en": "Statement to delete records", "fr": "Instruction pour supprimer des enregistrements" });
    static dropTableLabel = () => lm({ "de": "drop table <Tabelle>", "en": "drop table <table>", "fr": "drop table <table>" });
    static dropTableDetail = () => lm({ "de": "Anweisung zum Löschen einer Tabelle", "en": "Statement to delete a table", "fr": "Instruction pour supprimer une table" });
    static alterTableLabel = () => lm({
        "de": "alter table <Tabelle> <add, drop, alter, modify, rename> ...",
        "en": "alter table <table> <add, drop, alter, modify, rename> ...",
        "fr": "alter table <table> <add, drop, alter, modify, rename> ..."
    });
    static alterTableDetail = () => lm({
        "de": "Anweisung zum Ändern des Schemas (alter table <Tabelle> <add, drop, alter, modify, rename> ...)",
        "en": "Statement to change the schema (alter table <table> <add, drop, alter, modify, rename> ...)",
        "fr": "Instruction pour modifier le schéma (alter table <table> <add, drop, alter, modify, rename> ...)"
    });
    static selectLabel = () => lm({
        "de": "select <Spalten> from <Tabellen> where <Bedingung>",
        "en": "select <columns> from <tables> where <condition>",
        "fr": "select <colonnes> from <tables> where <condition>"
    });
    static selectDetail = () => lm({ "de": "Select-Anweisung", "en": "Select statement", "fr": "Instruction select" });
    static createTableLabel = () => lm({
        "de": "create table <Tabellenbezeichner> (<Spaltendefinitionen>)",
        "en": "create table <table name> (<column definitions>)",
        "fr": "create table <nom de la table> (<définitions des colonnes>)"
    });
    static createTableDetail = () => lm({
        "de": "Create table-Anweisung (Erstellt eine neue Tabelle)",
        "en": "Create table statement (creates a new table)",
        "fr": "Instruction create table (crée une nouvelle table)"
    });

    // ---------------------------------------------------------------- hover texts (markdown)
    private static hoverSelect = () => lm({
        "de": "```\nselect spalte1, spalte2, ..., spalteN from tabelle where <Bedingung>\n``` \nsucht alle Zeilen der Tabelle, die der Bedingung genügen (**Selektion**) und gibt davon die angegebenen Spalten aus (**Projektion**). Das Ergebnis der ```select```-Anweisung ist wieder eine Tabelle. \n ",
        "en": "```\nselect column1, column2, ..., columnN from table where <condition>\n``` \nfinds all rows of the table which satisfy the condition (**selection**) and returns the given columns of them (**projection**). The result of the ```select``` statement is a table again. \n ",
        "fr": "```\nselect colonne1, colonne2, ..., colonneN from table where <condition>\n``` \nrecherche toutes les lignes de la table qui remplissent la condition (**sélection**) et en renvoie les colonnes indiquées (**projection**). Le résultat de l'instruction ```select``` est à nouveau une table. \n "
    });

    private static hoverWhere = () => lm({
        "de": "```\n... where <Bedingung>\n``` \nHinter ```where``` steht immer eine Bedingung, d.h. ein Term mit booleschem Wert (```true``` oder ```false```). Die Anweisung wird für alle Zeilen ausgeführt, die der Bedingung genügen, d.h. für die der Term den Wert ```true``` ergibt. \n ",
        "en": "```\n... where <condition>\n``` \n```where``` is always followed by a condition, i.e. a term with a boolean value (```true``` or ```false```). The statement is executed for all rows which satisfy the condition, i.e. for which the term evaluates to ```true```. \n ",
        "fr": "```\n... where <condition>\n``` \n```where``` est toujours suivi d'une condition, c.-à-d. d'une expression de valeur booléenne (```true``` ou ```false```). L'instruction est exécutée pour toutes les lignes qui remplissent la condition, c.-à-d. pour lesquelles l'expression vaut ```true```. \n "
    });

    private static hoverDelete = () => lm({
        "de": "```\ndelete from tabelle where <Bedingung>\n``` \nlöscht alle Zeilen der Tabelle, die der Bedingung genügen. \n ",
        "en": "```\ndelete from table where <condition>\n``` \ndeletes all rows of the table which satisfy the condition. \n ",
        "fr": "```\ndelete from table where <condition>\n``` \nsupprime toutes les lignes de la table qui remplissent la condition. \n "
    });

    private static hoverInsert = () => lm({
        "de": "```\ninsert into tabelle (Spalte1, Spalte2, ..., SpalteN) values (Wert1, ..., WertN), (Wert1, ..., WertN), ... \n``` \nFügt Datensätze in eine Tabelle ein. Die Werte ```Wert1, ..., WertN``` müssen den angegebenen Spalten ```Spalte1, ..., SpalteN``` entsprechen.\n ",
        "en": "```\ninsert into table (column1, column2, ..., columnN) values (value1, ..., valueN), (value1, ..., valueN), ... \n``` \nInserts records into a table. The values ```value1, ..., valueN``` have to correspond to the given columns ```column1, ..., columnN```.\n ",
        "fr": "```\ninsert into table (colonne1, colonne2, ..., colonneN) values (valeur1, ..., valeurN), (valeur1, ..., valeurN), ... \n``` \nInsère des enregistrements dans une table. Les valeurs ```valeur1, ..., valeurN``` doivent correspondre aux colonnes indiquées ```colonne1, ..., colonneN```.\n "
    });

    private static hoverUpdate = () => lm({
        "de": "```\nupdate tabelle set Spalte1 = Wert1, Spalte2 = Wert2, ..., SpalteN = WertN where <Bedingung> \n``` \nÄndert in allen Datensätzen der Tabelle, die der Bedingung genügen, die Werte in den angegebenen Spalten ```Spalte1, ..., SpalteN```.\n ",
        "en": "```\nupdate table set column1 = value1, column2 = value2, ..., columnN = valueN where <condition> \n``` \nChanges the values in the given columns ```column1, ..., columnN``` in all records of the table which satisfy the condition.\n ",
        "fr": "```\nupdate table set colonne1 = valeur1, colonne2 = valeur2, ..., colonneN = valeurN where <condition> \n``` \nModifie les valeurs des colonnes indiquées ```colonne1, ..., colonneN``` dans tous les enregistrements de la table qui remplissent la condition.\n "
    });

    private static hoverModulo = () => lm({
        "de": "```\na % b\n```  \n (sprich: 'a modulo b') berechnet den **Rest** der ganzzahligen Division a/b.",
        "en": "```\na % b\n```  \n (read: 'a modulo b') calculates the **remainder** of the integer division a/b.",
        "fr": "```\na % b\n```  \n (lire : « a modulo b ») calcule le **reste** de la division entière a/b."
    });

    private static hoverEqual = () => lm({
        "de": "```\na = b\n```  \nergibt genau dann ```true```, wenn ```a``` und ```b``` gleich sind.  \n```=``` nennt man **Vergleichsoperator**. \n\n**Tipp:** In SQL gibt es auch einen **Ungleich-Operator**: ```<>```",
        "en": "```\na = b\n```  \nis ```true``` if and only if ```a``` and ```b``` are equal.  \n```=``` is called **comparison operator**. \n\n**Hint:** SQL also has a **not-equal operator**: ```<>```",
        "fr": "```\na = b\n```  \nvaut ```true``` si et seulement si ```a``` et ```b``` sont égaux.  \n```=``` est appelé **opérateur de comparaison**. \n\n**Astuce :** SQL possède aussi un **opérateur « différent de »** : ```<>```"
    });

    private static hoverLowerOrEqual = () => lm({
        "de": "```\na <= b\n```  \nergibt genau dann ```true```, wenn der Wert von ```a``` kleiner oder gleich dem Wert von ```b``` ist.",
        "en": "```\na <= b\n```  \nis ```true``` if and only if the value of ```a``` is less than or equal to the value of ```b```.",
        "fr": "```\na <= b\n```  \nvaut ```true``` si et seulement si la valeur de ```a``` est inférieure ou égale à la valeur de ```b```."
    });

    private static hoverGreaterOrEqual = () => lm({
        "de": "```\na >= b\n```  \nergibt genau dann ```true```, wenn der Wert von ```a``` größer oder gleich dem Wert von ```b``` ist.",
        "en": "```\na >= b\n```  \nis ```true``` if and only if the value of ```a``` is greater than or equal to the value of ```b```.",
        "fr": "```\na >= b\n```  \nvaut ```true``` si et seulement si la valeur de ```a``` est supérieure ou égale à la valeur de ```b```."
    });

    private static hoverNotEqual = () => lm({
        "de": "```\na <> b\n```  \nergibt genau dann ```true```, wenn ```a``` und ```b``` **un**gleich sind.  \n```<>``` nennt man **Ungleich-Operator**.",
        "en": "```\na <> b\n```  \nis ```true``` if and only if ```a``` and ```b``` are **not** equal.  \n```<>``` is called **not-equal operator**.",
        "fr": "```\na <> b\n```  \nvaut ```true``` si et seulement si ```a``` et ```b``` sont **différents**.  \n```<>``` est appelé **opérateur « différent de »**."
    });

    /** hover texts of keywords and operators */
    static keywordDescriptions: { [keyword: string]: () => string } = {
        "select": EditorMessages.hoverSelect,
        "from": EditorMessages.hoverSelect,
        "where": EditorMessages.hoverWhere,
        "delete": EditorMessages.hoverDelete,
        "insert": EditorMessages.hoverInsert,
        "values": EditorMessages.hoverInsert,
        "update": EditorMessages.hoverUpdate,
        "%": EditorMessages.hoverModulo,
        "=": EditorMessages.hoverEqual,
        "<=": EditorMessages.hoverLowerOrEqual,
        ">=": EditorMessages.hoverGreaterOrEqual,
        "<>": EditorMessages.hoverNotEqual,
    }

}
