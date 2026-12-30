import { lm } from "../../language/LanguageManager";

export class TreeviewMessages {
    static caption = () => lm({
        'de': 'Überschrift',
        'en': 'Caption',
        'fr': "Titre"
    });

    static newElement = () => lm({
        'de': 'Neues Element anlegen...',
        'en': 'Create new element...',
        'fr': "Créer un nouvel élément...",
    });

    static newFolder = (parentFolder: string) => lm({
        'de': "Neuen Ordner anlegen (unterhalb " + parentFolder + ")",
        'en': 'Create new folder (as subfolder of ' + parentFolder + ')...',
        'fr': "Créer un dossier (dans " + parentFolder + ")...",
    });
    
    static rename = () => lm({
        'de': 'Umbenennen',
        'en': 'Rename',
        'fr': "Renommer"
    });

    static delete = () => lm({
        'de': `Löschen`,
        'en': `Delete`,
        'fr': "Supprimer"
    });
    
    static openContextMenu = () => lm({
        'de': 'Kontextmenü aufrufen',
        'en': 'Open context menu',
        'fr': "Ouvrir le menu contextuel"
    });

    static confirmDelete = () => lm({
        'de': `Wirklich löschen?`,
        'en': `Are you sure to delete this elements/folders?`,
        'fr': "Vraiment supprimer ?"
    });
    
    
    static addElements = () => lm({
        'de': 'Elemente hinzufügen',
        'en': 'Add elements',
        'fr': "Ajouter des éléments"
    });
    
    static addFolder = () => lm({
        'de': 'Ordner hinzufügen (auf oberster Ebene)',
        'en': 'Add folder (at root level)',
        'fr': "Ajouter un dossier (au niveau supérieur)",
    });
    
    static collapseAll = () => lm({
        'de': 'Alle Ordner zusammenfalten',
        'en': 'Collapse all folders',
        'fr': "Réduire tous les dossiers"
    });

    static filter = () => lm({
        'de': 'Filtern',
        'en': 'Filter',
        'fr': "Filtrer"
    });

    static cancelFilter = () => lm({
        'de': 'Filter beenden (Esc)',
        'en': 'Close filter (Esc)',
        'fr': "Fermer le filtre (Échap)"
    });

    static filterPlaceholder = () => lm({
        'de': 'Filtern... (↑↓ wählen, Enter öffnen)',
        'en': 'Filter... (↑↓ choose, Enter open)',
        'fr': "Filtrer... (↑↓ choisir, Entrée ouvrir)"
    });

    static clearFilter = () => lm({
        'de': 'Filter löschen (Esc)',
        'en': 'Clear filter (Esc)',
        'fr': 'Effacer le filtre (Échap)'
    });

    static quickFilterPlaceholder = () => lm({
        'de': 'Schnellfilter (↑↓, Enter)',
        'en': 'Quick filter (↑↓, Enter)',
        'fr': 'Filtre rapide (↑↓, Entrée)'
    });

    static elementsFolders = () => lm({
        'de': 'Elemente/Ordner',
        'en': 'elements/folders',
        'fr': "éléments/dossiers"
    });
    
    
    
}