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
        "de": `Die Escape-Sequenz \\${char} gibt es nicht.`,
        "en": `The escape sequence \\${char} doesn't exist.`,
        "fr": `La séquence d'échappement \\${char} n'existe pas.`
    })

    static EndOfCharConstantExpected = () => lm({
        "de": "Das Ende der char-Konstante wird erwartet (').",
        "en": "Expected the end of the char constant (').",
        "fr": "La fin de la constante char est attendue (')."
    })

    static UnknownUnicodeCharacter = (hex: string) => lm({
        "de": `Unbekanntes Unicode-Zeichen: u${hex}`,
        "en": `Unknown unicode character: u${hex}`,
        "fr": `Caractère Unicode inconnu : u${hex}`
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

    static FloatConstantWithRadix = () => lm({
        "de": "Eine float/double-Konstante darf nicht mit 0, 0b oder 0x beginnen.",
        "en": "A float/double constant must not start with 0, 0b or 0x.",
        "fr": "Une constante float/double ne doit pas commencer par 0, 0b ou 0x."
    })

    // Names of token types

    static Identifier = () => lm({ "de": "ein Bezeichner", "en": "an identifier", "fr": "un identificateur" })
    static IntegerConstant = () => lm({ "de": "eine Integer-Konstante", "en": "an integer constant", "fr": "une constante entière" })
    static FloatingPointConstant = () => lm({ "de": "eine Fließkomma-Konstante", "en": "a floating point constant", "fr": "une constante à virgule flottante" })
    static BooleanConstant = () => lm({ "de": "eine boolesche Konstante", "en": "a boolean constant", "fr": "une constante booléenne" })
    static StringConstant = () => lm({ "de": "eine Zeichenketten-Konstante", "en": "a string constant", "fr": "une chaîne de caractères" })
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
