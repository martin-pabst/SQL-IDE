import { lm } from "../../language/LanguageManager";

export class AccordionMessages {
    static createFolderTopmostLevel = () => lm({
        'de': 'Neuen Ordner auf oberster Ebene anlegen',
        'en': 'Create folder at topmost level',
        'fr': "Créer un dossier au niveau supérieur"
    });

    static cancel = () => lm({
        'de': 'Abbrechen',
        'en': 'Cancel',
        'fr': "Annuler"
    });


    static newFolder = () => lm({
        'de': 'Neuer Ordner',
        'en': 'New Folder',
        'fr': "Nouveau dossier"
    });

    static collapseAllFoders = () => lm({
        'de': 'Alle Ordner zusammenfalten',
        'en': 'Collapse all folders',
        'fr': "Réduire tous les dossiers"
    });

    static rename = () => lm({
        'de': 'Umbenennen',
        'en': 'Rename',
        'fr': "Renommer"
    });

    static createNewFolderBelow = (name: string) => lm({
        'de': "Neuen Unterordner anlegen (unterhalb '" + name + "')...",
        'en': 'Create new folder (below ' + name + "')...",
        'fr': "Créer un sous-dossier (dans '" + name + "')..."
    });

    static sureDelete = () => lm({
        'de': 'Ich bin mir sicher: löschen!',
        'en': "I'm sure: delete!",
        'fr': "Je suis sûr(e) : supprimer !"
    });

    static cannotDeleteNonEmptyFolder = () => lm({
        'de': 'Dieser Ordner kann nicht gelöscht werden, da er nicht leer ist.',
        'en': "Can't delete folder as it is not empty.",
        'fr': "Ce dossier ne peut pas être supprimé car il n'est pas vide."
    });

}