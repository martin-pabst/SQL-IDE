import { lm } from "../../../../tools/language/LanguageManager";

export class ProjectExplorerMessages {

    static confirmDeleteFileFolderRecursively = (numberOfFilesToDelete: number) => lm({
        'de': `Sie sind dabei, einen Ordner mitsamt aller darin enthaltenen Dateien und Unterordner rekursiv zu löschen.
Insgesamt betrifft dies ${numberOfFilesToDelete} Dateien und Ordner.
Diese Opertion kann nicht wieder rückgängig gemacht werden!
Sind Sie sicher?`,
        'en': `You are about to delete a folder with all its files and subfolders recursively.
This affects a total of ${numberOfFilesToDelete} files and folders.
This operation cannot be undone!
Are you sure?`,
        'fr': `Vous êtes sur le point de supprimer un dossier avec tous ses fichiers et sous-dossiers.\nAu total, ${numberOfFilesToDelete} fichiers et dossiers sont concernés.\nCette opération ne peut pas être annulée !\nÊtes-vous sûr(e) ?`
    });

    static confirmDeleteWorkspaceFolderRecursively = (numberOfWorkspacesToDelete: number) => lm({
        'de': `Sie sind dabei, einen Ordner mitsamt aller darin enthaltenen Datenbanken und Unterordner rekursiv zu löschen.
Insgesamt betrifft dies ${numberOfWorkspacesToDelete} Datenbanken und Ordner.
Diese Opertion kann nicht wieder rückgängig gemacht werden!
Sind Sie sicher?`,
        'en': `You are about to delete a folder with all its databases and subfolders recursively.
This affects a total of ${numberOfWorkspacesToDelete} databases and folders.
This operation cannot be undone!
Are you sure?`,
        'fr': `Vous êtes sur le point de supprimer un dossier avec toutes ses bases de données et tous ses sous-dossiers.\nAu total, ${numberOfWorkspacesToDelete} bases de données et dossiers sont concernés.\nCette opération ne peut pas être annulée !\nÊtes-vous sûr(e) ?`
    });


    static databaseSettings = () => lm({
        'de': 'Datenbank-Einstellungen',
        'en': 'Database settings',
        'fr': "Paramètres de la base de données"
    });

    static noWorkspaceSelected = () => lm({
        'de': 'Kein Workspace ausgewählt',
        'en': 'No workspace selected',
        'fr': "Aucun espace de travail sélectionné"
    });

    static newFile = () => lm({
        'de': 'Neue Datei...',
        'en': 'New file...',
        'fr': "Nouveau fichier..."
    });

    static firstChooseWorkspace = () => lm({
        'de': 'Bitte wählen Sie zuerst einen Workspace aus.',
        'en': 'Choose workspace first.',
        'fr': "Veuillez d'abord choisir un espace de travail."
    });

    static firstChooseWorkspaceBecauseFolderIsSelected = () => lm({
        'de': 'Bitte wählen Sie zuerst einen Workspace aus. Selektiert ist aktuell ein Ordner, kein Workspace.',
        'en': 'Choose workspace first. Currently a folder is selected, not a workspace.',
        'fr': "Veuillez d'abord choisir un espace de travail. Actuellement, un dossier est sélectionné, pas un espace de travail."
    });

    static serverNotReachable = () => lm({
        'de': 'Der Server ist nicht erreichbar!',
        'en': 'Server not reachable!',
        'fr': "Le serveur n'est pas joignable !"
    });

    static noFile = () => lm({
        'de': `Keine Datei vorhanden.
        
!!!!
!  !   
!  !   Hilf mit beim Datenschutz:
!  !   
!  !   Bitte achte darauf, keine 
!!!!   personenbezogenen Daten  
       im Programmtext einzugeben!
!!!!
!  !
!!!!`,
        'en': `No file present.
!!!!
!  !
!  !   Help with data protection:
!  !
!  !   Please make sure not to enter any
!!!!   personal data in the program text!

!!!!
!  !
!!!!`,
        'fr': `Aucun fichier.\n\n!!!!\n!  !\n!  !   Aidez à protéger les données :\n!  !\n!  !   Veillez à ne saisir aucune\n!!!!   donnée personnelle\n       dans le texte du programme !\n!!!!\n!  !\n!!!!`
    });

    static duplicate = () => lm({
        'de': 'Duplizieren',
        'en': 'Duplicate',
        'fr': "Dupliquer"
    });

    static exportAsFile = () => lm({
        'de': 'Als Datei exportieren',
        'en': 'Export as file',
        'fr': "Exporter dans un fichier"
    });

    static copy = () => lm({
        'de': 'Kopie',
        'en': 'copy',
        'fr': "copie"
    });

    static markAsAssignment = () => lm({
        'de': 'Als Hausaufgabe markieren',
        'en': 'Label as assignment',
        'fr': "Marquer comme devoir"
    });

    static removeAssignmentLabel = () => lm({
        'de': 'Hausaufgabenmarkierung entfernen',
        'en': 'Remove assignment label',
        'fr': "Retirer la marque de devoir"
    });

    static synchronizeWorkspaceWithRepository = () => lm({
        'de': 'Workspace mit Repository synchronisieren',
        'en': 'Synchronize workspace with repository',
        'fr': "Synchroniser l'espace de travail avec le dépôt"
    });

    static labeledAsAssignment = () => lm({
        'de': 'Wurde aus Hausaufgabe abgegeben',
        'en': 'Labeled as assignment',
        'fr': "A été rendu comme devoir"
    });

    static assignmentIsCorrected = () => lm({
        'de': 'Korrektur liegt vor',
        'en': 'Assignment is corrected',
        'fr': 'Devoir corrigé'
    });


    static Databases = () => lm({
        'de': 'Datenbanken',
        'en': 'Databases',
        'fr': "Bases de données"
    });

    static newDatabase = () => lm({
        'de': 'Neue Datenbank',
        'en': 'New database',
        'fr': "Nouvelle base de données"
    });

    static selectDatabase = () => lm({
        'de': 'Bitte Datenbank selektieren',
        'en': 'Select database',
        'fr': "Veuillez sélectionner une base de données"
    });

    static error = () => lm({
        'de': 'Fehler',
        'en': 'Error',
        'fr': "Erreur"
    });

    static displayOwnDatabases = () => lm({
        'de': 'Meine eigenen Datenbanken anzeigen',
        'en': 'Display own databases',
        'fr': "Afficher mes propres bases de données"
    });

    static importDatabase = () => lm({
        'de': 'Datenbank importieren',
        'en': 'Import database',
        'fr': "Importer une base de données"
    });

    static exportFolder = () => lm({
        'de': 'Ordner exportieren',
        'en': 'Export folder',
        'fr': "Exporter le dossier"
    });

    static exportToFile = () => lm({
        'de': 'Datenbank als Datei exportieren',
        'en': 'Export database to file',
        'fr': "Exporter la base de données dans un fichier"
    });

    static distributeToClass = () => lm({
        'de': 'An Klasse austeilen',
        'en': 'Distribute to class',
        'fr': "Distribuer à la classe"
    });

    static workspaceDistributed = (databaseName: string, className: string) => lm({
        'de': "Die Datenbank " + databaseName + " wurde an die Klasse " + className + " ausgeteilt. Sie wird sofort in der Datenbankliste der Schüler/innen erscheinen.\n Falls das bei einer Schülerin/einem Schüler nicht klappt, bitten Sie sie/ihn, sich kurz aus- und wieder einzuloggen.",
        'en': "Database " + databaseName + " gets distributed to class " + className + " . If it's not visible for a given student, she/he might logout and login to see it.",
        'fr': "La base de données " + databaseName + " a été distribuée à la classe " + className + ". Elle apparaîtra immédiatement dans la liste des bases de données des élèves.\nSi ce n'est pas le cas pour un(e) élève, demandez-lui de se déconnecter puis de se reconnecter.",
    });

    static distributeToStudents = () => lm({
        'de': 'An einzelne Schüler/-innen austeilen...',
        'en': 'Distribute to individual students...',
        'fr': "Distribuer à certains élèves..."
    });

    static settings = () => lm({
        'de': 'Einstellungen',
        'en': 'Settings',
        'fr': "Paramètres"
    });

    static noWorkspace = () => lm({
        'de': 'Keine Datenbank vorhanden',
        'en': 'No database',
        'fr': "Aucune base de données"
    });

    static myWorkspaces = () => lm({
        'de': 'Meine DATENBANKEN',
        'en': 'Own databases',
        'fr': "Mes BASES DE DONNÉES"
    });

    static NewFileName = () => lm({
        "de": "Datei",
        "en": "File",
        "fr": "Fichier",
    })

    static NewDatabaseName = () => lm({
        "de": "Datenbank",
        "en": "Database",
        "fr": "Espace de travail",
    })

    static FilenameHasBeenTruncated = (newLength: number) => lm({
        'de': `Der Dateiname wurde auf ${newLength} Zeichen gekürzt.`,
        'en': `Filename has been truncated to ${newLength} characters.`,
        'fr': `Le nom du fichier a été tronqué à ${newLength} caractères.`,
    });

    static cantMoveFilesToDatabaseFolder = () => lm({
        'de': `Dateien können nicht in einen Datenbank-Ordner verschoben/kopiert werden.`,
        'en': `Cannot move/copy files to database folder.`,
        'fr': `Impossible de déplacer/copier des fichiers vers le dossier de l'espace de travail.`,
    });
    
}