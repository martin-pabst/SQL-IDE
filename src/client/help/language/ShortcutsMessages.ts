import { lm, type TranslatedText } from "../../../tools/language/LanguageManager";

export class ShortcutsMessages {
    static pageTitle = () => lm({
        "de": "SQL-IDE: Tastaturkürzel",
        "en": "SQL-IDE: Keyboard shortcuts",
        "fr": "SQL-IDE : Raccourcis clavier"
    })

    static heading = () => lm({
        "de": "Tastaturkürzel",
        "en": "Keyboard shortcuts",
        "fr": "Raccourcis clavier"
    })

    static subtitle = () => lm({
        "de": "SQL-IDE: Editor und Ausführung von SQL-Anweisungen.",
        "en": "SQL-IDE: editor and execution of SQL statements.",
        "fr": "SQL-IDE : éditeur et exécution des instructions SQL."
    })

    /** §1 is replaced by the key Cmd, §2 by the key Ctrl */
    static macHint = () => lm({
        "de": "Auf dem Mac gilt §1 statt §2.",
        "en": "On a Mac, use §1 instead of §2.",
        "fr": "Sur Mac, utilisez §1 au lieu de §2."
    })

    static search = () => lm({
        "de": "Suche",
        "en": "Search",
        "fr": "Recherche"
    })

    static searchPlaceholder = () => lm({
        "de": "Taste oder Funktion ...",
        "en": "Key or function ...",
        "fr": "Touche ou fonction ..."
    })

    static topics = () => lm({
        "de": "Themen",
        "en": "Topics",
        "fr": "Thèmes"
    })

    static emptySearch = () => lm({
        "de": "Kein Tastaturkürzel passt zur Suche.",
        "en": "No shortcut matches your search.",
        "fr": "Aucun raccourci ne correspond à la recherche."
    })

    /** between alternative key combinations */
    static or = () => lm({
        "de": "oder",
        "en": "or",
        "fr": "ou"
    })
}

/**
 * Names of keys used in key combinations (see Shortcut.keys). Keys not listed here (F1, K, #, ...)
 * are shown as they are.
 */
export const keyNames: Record<string, TranslatedText> = {
    Ctrl: () => lm({ "de": "Strg", "en": "Ctrl", "fr": "Ctrl" }),
    Cmd: () => "Cmd",
    Shift: () => lm({ "de": "Shift", "en": "Shift", "fr": "Maj" }),
    Alt: () => "Alt",
    Enter: () => lm({ "de": "Enter", "en": "Enter", "fr": "Entrée" }),
    Space: () => lm({ "de": "Leertaste", "en": "Space", "fr": "Espace" }),
    Home: () => lm({ "de": "Pos1", "en": "Home", "fr": "Début" }),
    End: () => lm({ "de": "Ende", "en": "End", "fr": "Fin" }),
    PageUp: () => lm({ "de": "Bild ↑", "en": "PgUp", "fr": "Pg préc" }),
    PageDown: () => lm({ "de": "Bild ↓", "en": "PgDn", "fr": "Pg suiv" }),
    Up: () => "↑",
    Down: () => "↓",
    Left: () => "←",
    Right: () => "→",
    Arrows: () => lm({ "de": "Pfeiltasten", "en": "Arrow keys", "fr": "Flèches" }),
    MouseWheel: () => lm({ "de": "Mausrad", "en": "Mouse wheel", "fr": "Molette" }),
    Click: () => lm({ "de": "Klick", "en": "Click", "fr": "Clic" }),
    Drag: () => lm({ "de": "Ziehen mit der Maus", "en": "Drag with the mouse", "fr": "Glisser avec la souris" }),
}

export type Shortcut = {
    /**
     * Key combination: keys joined by "+", " / " between keys which replace each other ("Alt+Up / Down"),
     * " | " between alternative combinations ("Ctrl+# | Ctrl+,"). Key names: see keyNames.
     */
    keys: string | TranslatedText,
    text: TranslatedText
}

export type ShortcutSection = {
    id: string,
    heading: TranslatedText,
    /** shorter caption for the menu, if the heading is too long */
    menuCaption?: TranslatedText,
    shortcuts: Shortcut[]
}

export const shortcutSections: ShortcutSection[] = [
    {
        id: "general",
        heading: () => lm({ "de": "Allgemein", "en": "General", "fr": "Général" }),
        shortcuts: [
            {
                keys: "F1",
                text: () => lm({
                    "de": "Öffnet die Eingabeleiste für Editor-Befehle",
                    "en": "Opens the command palette of the editor",
                    "fr": "Ouvre la palette de commandes de l'éditeur"
                })
            },
            {
                keys: "Ctrl+MouseWheel",
                text: () => lm({ "de": "Editor-Zoom", "en": "Zoom the editor", "fr": "Zoom de l'éditeur" })
            },
        ]
    },
    {
        id: "sql",
        heading: () => lm({ "de": "SQL-Anweisungen ausführen", "en": "Executing SQL statements", "fr": "Exécuter des instructions SQL" }),
        shortcuts: [
            {
                keys: "Ctrl+Enter",
                text: () => lm({
                    "de": "Die markierten SQL-Anweisungen bzw. die Anweisung am Cursor ausführen",
                    "en": "Execute the selected SQL statements or the statement at the cursor",
                    "fr": "Exécuter les instructions SQL sélectionnées ou celle située au niveau du curseur"
                })
            },
            {
                keys: "Ctrl+Left",
                text: () => lm({
                    "de": "Das letzte schreibende SQL-Statement rückgängig machen (Rollback)",
                    "en": "Undo the last SQL statement that modified the database (rollback)",
                    "fr": "Annuler la dernière instruction SQL ayant modifié la base de données (rollback)"
                })
            },
        ]
    },
    {
        id: "editing",
        heading: () => lm({ "de": "Grundlegendes Editieren", "en": "Basic editing", "fr": "Édition de base" }),
        shortcuts: [
            {
                keys: "Ctrl+X",
                text: () => lm({
                    "de": "Ausschneiden (ganze Zeile, falls nichts markiert)",
                    "en": "Cut (the whole line if nothing is selected)",
                    "fr": "Couper (toute la ligne si rien n'est sélectionné)"
                })
            },
            {
                keys: "Ctrl+C",
                text: () => lm({
                    "de": "In die Zwischenablage kopieren (ganze Zeile, falls nichts markiert)",
                    "en": "Copy to the clipboard (the whole line if nothing is selected)",
                    "fr": "Copier dans le presse-papiers (toute la ligne si rien n'est sélectionné)"
                })
            },
            {
                keys: "Alt+Up / Down",
                text: () => lm({
                    "de": "Den markierten Bereich (bzw. die aktuelle Zeile, falls nichts markiert) nach oben/unten verschieben",
                    "en": "Move the selection (or the current line if nothing is selected) up/down",
                    "fr": "Déplacer la sélection (ou la ligne actuelle si rien n'est sélectionné) vers le haut/bas"
                })
            },
            {
                keys: "Shift+Alt+Up / Down",
                text: () => lm({
                    "de": "Den markierten Bereich (bzw. die aktuelle Zeile, falls nichts markiert) nach oben/unten verdoppeln",
                    "en": "Duplicate the selection (or the current line if nothing is selected) upwards/downwards",
                    "fr": "Dupliquer la sélection (ou la ligne actuelle si rien n'est sélectionné) vers le haut/bas"
                })
            },
            {
                keys: "Ctrl+Shift+K",
                text: () => lm({
                    "de": "Die ganze Zeile löschen",
                    "en": "Delete the whole line",
                    "fr": "Supprimer toute la ligne"
                })
            },
            {
                keys: "Ctrl+Shift+Enter",
                text: () => lm({
                    "de": "Eine Zeile oberhalb des Cursors einfügen",
                    "en": "Insert a line above the cursor",
                    "fr": "Insérer une ligne au-dessus du curseur"
                })
            },
            {
                keys: "Ctrl+K",
                text: () => lm({
                    "de": "Finde die korrespondierende Klammer",
                    "en": "Jump to the matching bracket",
                    "fr": "Aller à la parenthèse correspondante"
                })
            },
            {
                keys: "Home / End",
                text: () => lm({
                    "de": "Gehe an den Beginn/ans Ende der Zeile",
                    "en": "Go to the beginning/end of the line",
                    "fr": "Aller au début/à la fin de la ligne"
                })
            },
            {
                keys: "Ctrl+Home / End",
                text: () => lm({
                    "de": "Gehe an den Beginn/ans Ende der Datei",
                    "en": "Go to the beginning/end of the file",
                    "fr": "Aller au début/à la fin du fichier"
                })
            },
            {
                keys: "Ctrl+Up / Down",
                text: () => lm({
                    "de": "Scrolle rauf/runter, ohne die Cursorposition zu ändern",
                    "en": "Scroll up/down without moving the cursor",
                    "fr": "Défiler vers le haut/bas sans déplacer le curseur"
                })
            },
            {
                keys: "Alt+PageUp / PageDown",
                text: () => lm({
                    "de": "Blättere eine Seite rauf/runter, ohne die Cursorposition zu ändern",
                    "en": "Scroll one page up/down without moving the cursor",
                    "fr": "Défiler d'une page vers le haut/bas sans déplacer le curseur"
                })
            },
            {
                // the key left of Enter on a german keyboard is the key "/" on an english one and ":" on a french one
                keys: () => lm({
                    "de": "Ctrl+# | Ctrl+,",
                    "en": "Ctrl+/ | Ctrl+,",
                    "fr": "Ctrl+: | Ctrl+,"
                }),
                text: () => lm({
                    "de": "Kommentiere den markierten Bereich/die Zeile ein/aus",
                    "en": "Comment/uncomment the selection/the current line",
                    "fr": "Commenter/décommenter la sélection/la ligne actuelle"
                })
            },
            {
                keys: "Shift+Alt+A",
                text: () => lm({
                    "de": "Blockkommentar ein/aus",
                    "en": "Toggle block comment",
                    "fr": "Ajouter/supprimer un commentaire de bloc"
                })
            },
            {
                keys: "Ctrl+G",
                text: () => lm({
                    "de": "Gehe zu Zeile ...",
                    "en": "Go to line ...",
                    "fr": "Aller à la ligne ..."
                })
            },
        ]
    },
    {
        id: "search",
        heading: () => lm({ "de": "Suchen/Ersetzen", "en": "Find and replace", "fr": "Rechercher et remplacer" }),
        shortcuts: [
            {
                keys: "Ctrl+F",
                text: () => lm({ "de": "Suchen", "en": "Find", "fr": "Rechercher" })
            },
            {
                keys: "Ctrl+H",
                text: () => lm({ "de": "Suchen und Ersetzen", "en": "Find and replace", "fr": "Rechercher et remplacer" })
            },
            {
                keys: "F3 / Shift+F3",
                text: () => lm({
                    "de": "Finde nächstes/vorhergehendes",
                    "en": "Find next/previous",
                    "fr": "Occurrence suivante/précédente"
                })
            },
            {
                keys: "Alt+Enter",
                text: () => lm({
                    "de": "Markiere alle Fundstellen und setze je einen Cursor hinein",
                    "en": "Select all matches and put a cursor into each of them",
                    "fr": "Sélectionner toutes les occurrences et placer un curseur dans chacune"
                })
            },
        ]
    },
    {
        id: "cursors",
        heading: () => lm({
            "de": "Arbeiten mit mehreren Cursorn gleichzeitig",
            "en": "Working with multiple cursors",
            "fr": "Travailler avec plusieurs curseurs"
        }),
        menuCaption: () => lm({ "de": "Mehrere Cursor", "en": "Multiple cursors", "fr": "Curseurs multiples" }),
        shortcuts: [
            {
                keys: "Ctrl+D",
                text: () => lm({
                    "de": "Findet das nächste Vorkommen des markierten Textes und setzt einen zusätzlichen Cursor hinein",
                    "en": "Find the next occurrence of the selected text and add a cursor there",
                    "fr": "Trouver l'occurrence suivante du texte sélectionné et y ajouter un curseur"
                })
            },
            {
                keys: "Alt+Click",
                text: () => lm({
                    "de": "Füge einen weiteren Cursor ein",
                    "en": "Add another cursor",
                    "fr": "Ajouter un curseur"
                })
            },
            {
                keys: "Ctrl+Alt+Up / Down",
                text: () => lm({
                    "de": "Füge einen weiteren Cursor eine Zeile darüber/darunter ein",
                    "en": "Add a cursor in the line above/below",
                    "fr": "Ajouter un curseur sur la ligne au-dessus/en dessous"
                })
            },
            {
                keys: "Ctrl+U",
                text: () => lm({
                    "de": "Mache die letzte Cursoraktion rückgängig",
                    "en": "Undo the last cursor operation",
                    "fr": "Annuler la dernière opération de curseur"
                })
            },
            {
                keys: "Shift+Alt+I",
                text: () => lm({
                    "de": "Füge je einen Cursor am Ende jeder markierten Zeile ein",
                    "en": "Add a cursor at the end of each selected line",
                    "fr": "Ajouter un curseur à la fin de chaque ligne sélectionnée"
                })
            },
            {
                keys: "Ctrl+Shift+L",
                text: () => lm({
                    "de": "Selektiere jedes Vorkommen des markierten Wortes im ganzen Text und füge je einen Cursor ein",
                    "en": "Select every occurrence of the selected word in the whole text and add a cursor to each",
                    "fr": "Sélectionner toutes les occurrences du mot sélectionné dans tout le texte et ajouter un curseur à chacune"
                })
            },
            {
                keys: "Ctrl+F2",
                text: () => lm({
                    "de": "Selektiere jedes Vorkommen des aktuellen Wortes im ganzen Text und füge je einen Cursor ein",
                    "en": "Select every occurrence of the current word in the whole text and add a cursor to each",
                    "fr": "Sélectionner toutes les occurrences du mot actuel dans tout le texte et ajouter un curseur à chacune"
                })
            },
        ]
    },
    {
        id: "selection",
        heading: () => lm({ "de": "Text selektieren", "en": "Selecting text", "fr": "Sélectionner du texte" }),
        shortcuts: [
            {
                keys: "Shift+Arrows",
                text: () => lm({
                    "de": "Selektiere zeichenweise",
                    "en": "Select character by character",
                    "fr": "Sélectionner caractère par caractère"
                })
            },
            {
                keys: "Ctrl+Shift+Arrows",
                text: () => lm({
                    "de": "Selektiere wortweise",
                    "en": "Select word by word",
                    "fr": "Sélectionner mot par mot"
                })
            },
            {
                keys: "Ctrl+L",
                text: () => lm({
                    "de": "Selektiere die aktuelle Zeile",
                    "en": "Select the current line",
                    "fr": "Sélectionner la ligne actuelle"
                })
            },
            {
                keys: "Shift+Alt+Right / Left",
                text: () => lm({
                    "de": "Aktuelle Selektion intelligent erweitern/verkleinern",
                    "en": "Expand/shrink the selection smartly",
                    "fr": "Étendre/réduire la sélection intelligemment"
                })
            },
            {
                keys: "Shift+Alt+Drag",
                text: () => lm({
                    "de": "Selektion eines rechteckigen Textbereiches",
                    "en": "Select a rectangular block of text",
                    "fr": "Sélectionner un bloc de texte rectangulaire"
                })
            },
            {
                keys: "Ctrl+Shift+Alt+Arrows",
                text: () => lm({
                    "de": "Selektion eines rechteckigen Textbereiches",
                    "en": "Select a rectangular block of text",
                    "fr": "Sélectionner un bloc de texte rectangulaire"
                })
            },
        ]
    },
    {
        id: "assist",
        heading: () => lm({ "de": "Programmierhilfen", "en": "Coding assistance", "fr": "Aide à la programmation" }),
        shortcuts: [
            {
                keys: "Ctrl+Space",
                text: () => lm({
                    "de": "Vorschläge machen (kontextsensitive Hilfe)",
                    "en": "Show suggestions (context-sensitive help)",
                    "fr": "Afficher des suggestions (aide contextuelle)"
                })
            },
            {
                keys: "Ctrl+Shift+Space",
                text: () => lm({
                    "de": "Parametervorschläge machen",
                    "en": "Show parameter hints",
                    "fr": "Afficher l'aide sur les paramètres"
                })
            },
            {
                keys: "Shift+Alt+F",
                text: () => lm({
                    "de": "Dokument formatieren",
                    "en": "Format the document",
                    "fr": "Formater le document"
                })
            },
            {
                keys: "Ctrl+Click",
                text: () => lm({
                    "de": "Gehe zur Definition des Symbols unter dem Mauszeiger",
                    "en": "Go to the definition of the symbol under the mouse pointer",
                    "fr": "Aller à la définition du symbole sous le pointeur de la souris"
                })
            },
        ]
    },
]
