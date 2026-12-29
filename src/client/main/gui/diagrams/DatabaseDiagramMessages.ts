import { lm } from "../../../../tools/language/LanguageManager";

export class DatabaseDiagramMessages {

    static TabHeading = () => lm({
        "de": "DB (Graph)",
        "en": "DB (graph)",
        "fr": "BD (graphe)"
    })

    static ArrangeAutomatically = () => lm({
        "de": "Automatisch anordnen",
        "en": "Arrange automatically",
        "fr": "Disposer automatiquement"
    })

    static ExpandAll = () => lm({
        "de": "Alle aufklappen",
        "en": "Expand all",
        "fr": "Tout développer"
    })

    static CollapseAll = () => lm({
        "de": "Alle zuklappen",
        "en": "Collapse all",
        "fr": "Tout réduire"
    })

    static ConnectionsBlack =() => lm({
        "de": "Verbindungen schwarz",
        "en": "Black connections",
        "fr": "Connexions noires"
    })

    static ConnectionsColored = () => lm({
        "de": "Verbindungen farbig",
        "en": "Colored connections",
        "fr": "Connexions colorées"
    })

    static DownloadAsPng = () => lm({
        "de": "Als PNG-Datei herunterladen",
        "en": "Download as PNG file",
        "fr": "Télécharger au format PNG"
    })

    static WithTypes = () => lm({
        "de": "Mit Datentypen",
        "en": "With data types",
        "fr": "Avec types de données"
    })

    static WithoutTypes = () => lm({
        "de": "Ohne Datentypen",
        "en": "Without data types",
        "fr": "Sans types de données"
    })

    static ShowForeignKeys = () => lm({
        "de": "Fremdschlüsselspalten einblenden",
        "en": "Show foreign key columns",
        "fr": "Afficher les colonnes de clés étrangères"
    })

    static HideForeignKeys = () => lm({
        "de": "Fremdschlüsselspalten ausblenden",
        "en": "Hide foreign key columns",
        "fr": "Masquer les colonnes de clés étrangères"
    })

    static Menu = () => lm({
        "de": "Menü",
        "en": "Menu",
        "fr": "Menu"
    })

    static Filename = () => lm({
        "de": "Datenbankdiagramm",
        "en": "Database_diagram",
        "fr": "Diagramme_de_base_de_données"
    })

    static PngError = () => lm({
        "de": "Das Diagramm konnte nicht in eine PNG-Datei umgewandelt werden.",
        "en": "The diagram couldn't be converted to a PNG file.",
        "fr": "Le diagramme n'a pas pu être converti en fichier PNG."
    })

}
