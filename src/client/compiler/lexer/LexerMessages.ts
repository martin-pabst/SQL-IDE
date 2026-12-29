import { lm } from "../../../tools/language/LanguageManager.js";

/**
 * Messages of the lexer and names of the token types which have no fixed text (see TokenTypeReadable)
 */
export class LexerMessages {

    static EndOfFileInsideIdentifier = () => lm({
        "de": "Innerhalb eines in `` eingeschlossenen Bezeichners wurde das Ende der Datei erreicht.",
        "en": "Reached the end of the file inside an identifier enclosed in ``.",
        "fr": "La fin du fichier a été atteinte à l'intérieur d'un identificateur entouré de ``."
    })

    static UnknownEscapeSequence = (char: string) => lm({
        "de": `Die Escape-Sequenz \\${char} gibt es nicht, der Backslash wird daher ignoriert. Soll der Text einen Backslash enthalten, dann schreiben Sie \\\\.`,
        "en": `The escape sequence \\${char} doesn't exist, so the backslash is ignored. If the text is to contain a backslash, write \\\\.`,
        "fr": `La séquence d'échappement \\${char} n'existe pas, la barre oblique inverse est donc ignorée. Si le texte doit contenir une barre oblique inverse, écrivez \\\\.`
    })

    static BackslashHint = (quote: string) => lm({
        "de": `(\\${quote} steht für das Zeichen ${quote} und beendet die Konstante daher nicht. Für einen Backslash schreiben Sie \\\\.)`,
        "en": `(\\${quote} stands for the character ${quote}, so it doesn't end the constant. For a backslash write \\\\.)`,
        "fr": `(\\${quote} représente le caractère ${quote} et ne termine donc pas la constante. Pour une barre oblique inverse, écrivez \\\\.)`
    })

    static DoubleEqual = () => lm({
        "de": "In SQL vergleicht man mit einem einfachen Gleichheitszeichen: =",
        "en": "In SQL a single equals sign is used for comparisons: =",
        "fr": "En SQL, on compare avec un seul signe égal : ="
    })

    static InvalidNumber = (text: string) => lm({
        "de": `${text} ist keine gültige Zahl.`,
        "en": `${text} is not a valid number.`,
        "fr": `${text} n'est pas un nombre valide.`
    })

    static EndOfLineInsideString = () => lm({
        "de": "Innerhalb einer String-Konstante wurde das Zeilenende erreicht.",
        "en": "Reached the end of the line inside a string constant.",
        "fr": "La fin de la ligne a été atteinte à l'intérieur d'une chaîne de caractères."
    })

    static EndOfFileInsideComment = () => lm({
        "de": "Innerhalb eines Mehrzeilenkommentars (/*... */) wurde das Dateiende erreicht.",
        "en": "Reached the end of the file inside a multi-line comment (/*... */).",
        "fr": "La fin du fichier a été atteinte à l'intérieur d'un commentaire sur plusieurs lignes (/*... */)."
    })

    // Names of token types

    static Identifier = () => lm({ "de": "ein Bezeichner", "en": "an identifier", "fr": "un identificateur" })
    static IntegerConstant = () => lm({ "de": "eine Integer-Konstante", "en": "an integer constant", "fr": "une constante entière" })
    static FloatingPointConstant = () => lm({ "de": "eine Fließkomma-Konstante", "en": "a floating point constant", "fr": "une constante à virgule flottante" })
    static BooleanConstant = () => lm({ "de": "eine boolesche Konstante", "en": "a boolean constant", "fr": "une constante booléenne" })
    static StringConstant = () => lm({ "de": "eine Zeichenketten-Konstante", "en": "a string constant", "fr": "une chaîne de caractères" })
    static BlobConstant = () => lm({ "de": "eine Blob-Konstante", "en": "a blob constant", "fr": "une constante blob" })
    static CharConstant = () => lm({ "de": "eine char-Konstante", "en": "a char constant", "fr": "une constante char" })
    static Space = () => lm({ "de": "ein Leerzeichen", "en": "a space", "fr": "une espace" })
    static Tab = () => lm({ "de": "ein Tabulatorzeichen", "en": "a tab character", "fr": "une tabulation" })
    static Newline = () => lm({ "de": "ein Zeilenumbruch", "en": "a line break", "fr": "un saut de ligne" })
    static IdentifierChar = () => lm({ "de": "eines der Zeichen a..z, A..Z, _", "en": "one of the characters a..z, A..Z, _", "fr": "l'un des caractères a..z, A..Z, _" })
    static Comment = () => lm({ "de": "ein Kommentar", "en": "a comment", "fr": "un commentaire" })
    static EndOfProgram = () => lm({ "de": "das Ende des Programms", "en": "the end of the program", "fr": "la fin du programme" })

    // abbreviations of line and column in lists of errors
    static LineShort = () => lm({ "de": "Z", "en": "L", "fr": "L" })
    static ColumnShort = () => lm({ "de": "S", "en": "C", "fr": "C" })

}
