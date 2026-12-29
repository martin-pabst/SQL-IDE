import { lm } from "../../../../tools/language/LanguageManager";

export class AdminMessages {
    static schoolsWithAdmins = () => lm({
        'de': 'Schulen mit Admins',
        'en': 'Schools with admins',
        'fr': "Écoles avec administrateurs"
    });

    static schools = () => lm({
        'de': 'Schulen',
        'en': 'Schools',
        'fr': "Écoles"
    });
    
    static identifier = () => lm({
        'de': 'Bezeichnung',
        'en': 'Identifier',
        'fr': "Désignation"
    });
    
    static abbreviation = () => lm({
        'de': 'Kürzel',
        'en': 'Abbr.',
        'fr': "Abrév."
    });
    
    static vidisID = () => lm({
        'de': 'Vidis-Kennung',
        'en': 'Vidis-id',
        'fr': "Identifiant Vidis"
    });
    
    static classes = () => lm({
        'de': 'Klassen',
        'en': 'classes',
        'fr': "Classes"
    });
    
    static users = () => lm({
        'de': 'Users',
        'en': 'Users',
        'fr': "Utilisateurs"
    });
    
    static teachers = () => lm({
        'de': 'Lehrkräfte',
        'en': 'Teachers',
        'fr': "Enseignants"
    });
    
    static changePassword = () => lm({
        'de': 'Passwort ändern...',
        'en': 'Change password...',
        'fr': "Changer le mot de passe..."
    });
    
    static moveToSchool = () => lm({
        'de': 'Versetzen in Schule...',
        'en': 'Move to school...',
        'fr': "Transférer dans une école..."
    });
    
    static username = () => lm({
        'de': 'Benutzername',
        'en': 'Username',
        'fr': "Nom d'utilisateur"
    });
    
    static firstName = () => lm({
        'de': 'Rufname',
        'en': 'First name',
        'fr': "Prénom"
    });
    
    static name = () => lm({
        'de': 'Name',
        'en': 'Name',
        'fr': "Nom"
    });
    
    static lastName = () => lm({
        'de': 'Familienname',
        'en': 'Last name',
        'fr': "Nom de famille"
    });
    
    static vidisAbbreviation = () => lm({
        'de': 'Vidis-Kürzel',
        'en': 'Vidis-Abbr.',
        'fr': "Abrév. Vidis"
    });

    static isAdmin = () => lm({
        'de': 'Admin',
        'en': 'Admin',
        'fr': "Admin"
    });
    
    static locked = () => lm({
        'de': 'Locked',
        'en': 'Locked',
        'fr': "Verrouillé"
    });
    
    static selectTeacherToMove = () => lm({
        'de': "Zum Verschieben in eine andere Schule muss genau eine Lehrkraft ausgewählt werden.",
        'en': 'Select teacher to move.',
        'fr': "Pour un transfert dans une autre école, il faut sélectionner exactement un(e) enseignant(e)."
    });

    static schoolsIdenticalThereforeNothingToDo = () => lm({
        'de': "Die gewählte Schule stimmt mit der bisherigen Schule überein, es wird daher nichts verändert.",
        'en': 'Selected school is equal to old school, therefore nothing to do.',
        'fr': "L'école choisie est identique à l'école actuelle, rien n'est donc modifié."
    });
    
    static errorMovingTeacher = () => lm({
        'de': 'Fehler beim Versetzen der Lehrkraft: ',
        'en': 'Error moving teacher to other school: ',
        'fr': "Erreur lors du transfert de l'enseignant(e) : "
    });
    
    static chooseAdminToChangePassword = () => lm({
        'de': "Zum Ändern eines Passworts muss genau ein Admin ausgewählt werden.",
        'en': 'Select one admin to change her/his password.',
        'fr': "Pour changer un mot de passe, il faut sélectionner exactement un administrateur."
    });
    
    static pleaseWaitForPasswordHashing = () => lm({
        'de': "Bitte warten, das Hashen <br> des Passworts kann <br>bis zu 1 Minute<br> dauern...",
        'en': 'Please wait. Password hashing <br> may take up to 1 minute.',
        'fr': "Veuillez patienter, le hachage <br> du mot de passe peut <br>durer jusqu'à 1 minute..."
    });
    
    static passwordChangedSuccessfully = (firstname: string, lastname: string, username: string) => lm({
        'de': 'Das Passwort für ' + firstname + " " + lastname + " (" + username + ") wurde erfolgreich geändert.",
        'en': 'The password of ' + firstname + " " + lastname + " (" + username + ") has been changed successfully.",
        'fr': "Le mot de passe de " + firstname + " " + lastname + " (" + username + ") a été modifié avec succès."
    });
 
    static errorSettingPassword = () => lm({
        'de': 'Fehler beim Ändern des Passworts: ',
        'en': 'Error when setting password: ',
        'fr': "Erreur lors de la modification du mot de passe : "
    });

    static nameOfSchool = () => lm({
        'de': 'Name der Schule',
        'en': 'Name of school',
        'fr': "Nom de l'école"
    });
    
    static teachersOfSchool = () => lm({
        'de': 'Lehrkräfte der Schule ',
        'en': 'Teachers of school ',
        'fr': "Enseignants de l'école "
    });
    
    static errorFetchingData = () => lm({
        'de': 'Fehler beim Holen der Daten: ',
        'en': 'Error fetching data: ',
        'fr': "Erreur lors de la récupération des données : "
    });
    
    static selectSchoolToAddTeachers = () => lm({
        'de': "Wenn Sie Lehrkräfte hinzufügen möchten, muss links genau eine Schule ausgewählt sein.",
        'en': 'Select a school (in left table) to add teachers.',
        'fr': "Pour ajouter des enseignants, exactement une école doit être sélectionnée à gauche."
    });
    
    static classesWithStudents = () => lm({
        'de': 'Klassen mit Schülern',
        'en': 'Classes with students',
        'fr': "Classes avec élèves"
    });
    
    static count = () => lm({
        'de': 'Anz.',
        'en': 'Count',
        'fr': "Nb"
    });
    
    static teacher = () => lm({
        'de': 'Lehrkraft',
        'en': 'Teacher',
        'fr': "Enseignant(e)"
    });
    
    static secondTeacher = () => lm({
        'de': 'Zweitlehrkraft',
        'en': 'Second teacher',
        'fr': "Deuxième enseignant(e)"
    });
    
    static noSecondTeacher = () => lm({
        'de': 'Keine Zweitlehrkraft',
        'en': 'No second teacher',
        'fr': "Pas de deuxième enseignant(e)"
    });
    
    static students = () => lm({
        'de': 'Schüler/-innen',
        'en': 'Students',
        'fr': "Élèves"
    });
    
    static changeClass = () => lm({
        'de': 'Klasse ändern...',
        'en': 'Change class...',
        'fr': "Changer de classe..."
    });
    
    static classWord = () => lm({
        'de': 'Klasse',
        'en': 'class',
        'fr': "Classe"
    });
    
    static nickname = () => lm({
        'de': 'Nickname (kein Klartext!)',
        'en': 'Nickname (not real name!)',
        'fr': "Pseudonyme (pas le vrai nom !)"
    });

    static vidisClass = () => lm({
        'de': 'Vidis-Klasse',
        'en': 'Vidis-class',
        'fr': "Classe Vidis"
    });
    
    static movedStudentsSuccessfully = (classIdentifier: string) => lm({
        'de': 'Die Schüler/-innen wurden erfolgreich in die Klasse ' + classIdentifier + ' verschoben.',
        'en': 'Successfully moved students to class ' + classIdentifier + '.',
        'fr': "Les élèves ont été transférés avec succès dans la classe " + classIdentifier + "."
    });
    
    static errorMovingStudents = () => lm({
        'de': 'Fehler beim Versetzen der Schüler/-innen: ',
        'en': 'Error moving students to other class: ',
        'fr': "Erreur lors du transfert des élèves : "
    });
    
    static selectStudentToSetPassword = () => lm({
        'de': 'Zum Ändern eines Passworts muss genau ein Schüler ausgewählt werden.',
        'en': 'Select student to set password.',
        'fr': "Pour changer un mot de passe, il faut sélectionner exactement un(e) élève."
    });
    
    static errorDeletingStudents = () => lm({
        'de': 'Fehler beim Löschen der Schüler/-innen: ',
        'en': 'Error deleting students: ',
        'fr': "Erreur lors de la suppression des élèves : "
    });
    
    static selectClassToAddStudents = () => lm({
        'de': 'Bitte wählen Sie links die Klasse aus, der die Schülerin/der Schüler hinzugefügt werden soll.',
        'en': 'Select class (in table on left side) to which new student belongs to.',
        'fr': "Veuillez sélectionner à gauche la classe à laquelle l'élève doit être ajouté(e)."
    });
    
    static errorCreatingUser = () => lm({
        'de': 'Beim Anlegen des Benutzers ist ein Fehler aufgetreten: ',
        'en': 'Error adding user: ',
        'fr': "Une erreur s'est produite lors de la création de l'utilisateur : "
    });

    static newClass = () => lm({
        'de': 'Neue Klasse: ',
        'en': 'New Class: ',
        'fr': "Nouvelle classe : "
    });
    
    static cancel = () => lm({
        'de': 'Abbrechen',
        'en': 'Cancel',
        'fr': "Annuler"
    });
    
    static ok = () => lm({
        'de': 'OK',
        'en': 'OK',
        'fr': "OK"
    });
    
    static chooseNewClass = () => lm({
        'de': 'Neue Klasse wählen',
        'en': 'Choose new class',
        'fr': "Choisir une nouvelle classe"
    });
    
    static exportImportSchools = () => lm({
        'de': 'Schulen exp./imp.',
        'en': 'Export/import schools',
        'fr': "Exp./imp. écoles"
    });
    
    static exportSelectedSchools = () => lm({
        'de': 'Selektierte Schulen exportieren',
        'en': 'Export selected schools',
        'fr': "Exporter les écoles sélectionnées"
    });
    
    static importSchools = () => lm({
        'de': 'Schulen importieren:',
        'en': 'Import schools:',
        'fr': "Importer des écoles :"
    });
    
    static pleaseWaitForDataUpload = () => lm({
        'de': 'Die Daten werden hochgeladen. Bitte warten...',
        'en': 'Please wait for data to upload...',
        'fr': "Téléversement des données. Veuillez patienter..."
    });
    
    static errorSendingFiles = () => lm({
        'de': 'Fehler beim Senden der Dateien.',
        'en': 'Error sending files.',
        'fr': "Erreur lors de l'envoi des fichiers."
    });
    
    static moveTeacher = () => lm({
        'de': 'Lehrkraft verschieben: ',
        'en': 'Move teacher: ',
        'fr': "Transférer l'enseignant(e) : "
    });
    
    static oldSchool = () => lm({
        'de': 'Bisherige Schule',
        'en': 'Current school',
        'fr': "École actuelle"
    });

    static newSchool = () => lm({
        'de': 'Neue Schule',
        'en': 'New school',
        'fr': "Nouvelle école"
    });
    
    static nameOfTest = () => lm({
        'de': 'Name der Prüfung: ',
        'en': 'Test name: ',
        'fr': "Nom de l'examen : "
    });

    static templateWorkspace = () => lm({
        'de': 'Vorlage-Worksp.', // Spellcheck RESOLVED: shortening is intended, because it is used as a column header in a table and there is not much space
        'en': 'Template worksp.',
        'fr': "Esp. modèle" // Spellcheck RESOLVED: shortening is intended
    });
    
    static createNewTest = () => lm({
        'de': 'Neue Prüfung anlegen',
        'en': 'Create new test',
        'fr': "Créer un nouvel examen"
    });
    
    static newPassword = () => lm({
        'de': 'Neues Passwort:',
        'en': 'New Password:',
        'fr': "Nouveau mot de passe :"
    });
    
    static setPasswordFor = () => lm({
        'de': 'Passwort setzen für: ',
        'en': 'Set password for: ',
        'fr': "Définir le mot de passe pour : "
    });

    static manageTests = () => lm({
        'de': 'Prüfungen verwalten',
        'en': 'Manage tests',
        'fr': "Gérer les examens"
    });
    
    static noTemplateWorkspace = () => lm({
        'de': 'Kein Vorlage-Workspace',
        'en': 'No template workspace',
        'fr': "Aucun espace de travail modèle"
    });
    
    static pruefungen = () => lm({
        'de': 'Prüfungen',
        'en': 'Tests',
        'fr': "Examens"
    });
    
    static date = () => lm({
        'de': 'Datum',
        'en': 'Date',
        'fr': "Date"
    });
    
    static state = () => lm({
        'de': 'Zustand',
        'en': 'State',
        'fr': "État"
    });
    
    static mark = () => lm({
        'de': 'Note',
        'en': 'Mark',
        'fr': "Note"
    });
    
    static points = () => lm({
        'de': 'Punkte',
        'en': 'Points',
        'fr': "Points"
    });

    static comment = () => lm({
        'de': 'Kommentar',
        'en': 'Comment',
        'fr': "Commentaire"
    });
    
    static markShort = () => lm({
        'de': 'N',
        'en': 'M',
        'fr': "N"
    });
    
    static pointsShort = () => lm({
        'de': 'P',
        'en': 'P',
        'fr': "P"
    });
    
    static attendanceShort = () => lm({
        'de': 'anw.',
        'en': 'att.',
        'fr': "prés."
    });
 
    static attendance = () => lm({
        'de': 'Anwesend',
        'en': 'Attendance',
        'fr': "Présent(e)"
    });
 
    static manual = () => lm({
        'de': 'händisch',
        'en': 'manual',
        'fr': "manuel"
    });
 
    static modeShort = () => lm({
        'de': 'abw./verl.',
        'en': 'abs./ext.',
        'fr': "abs./prol."
    });

    static groupShort = () => lm({
        'de': 'Gr.',
        'en': 'Gr.',
        'fr': "Gr."
    });

    static groupLong = () => lm({
        'de': 'Gruppe (A oder B)',
        'en': 'Group (A or B)',
        'fr': "Groupe (A ou B)"
    });

    static modeLong = () => lm({
        'de': `Abwesend/verlängert`,
        'en': `Absent/extended`,
        'fr': "Absent(e)/prolongé"
    });

    static stateOfSelectedTest = () => lm({
        'de': 'Zustand der ausgewählten Prüfung:',
        'en': 'State of selected test:',
        'fr': "État de l'examen sélectionné :"
    });
    
    static templateWorkspacesCaption = () => lm({
        'de': 'Vorlage-Workspaces der selektierten Prüfung:',
        'en': 'Template workspaces of selected test:',
        'fr': "Espaces de travail modèles de l'examen sélectionné :"
    });

    static groupA = () => lm({
        'de': `Gruppe A:`,
        'en': `Group A:`,
        'fr': "Groupe A :"
    });
    
    static groupB = () => lm({
        'de': `Gruppe B:`,
        'en': `Group B:`,
        'fr': "Groupe B :"
    });
    
    
    static preparation = () => lm({
        'de': 'Vorbereitung',
        'en': 'Preparation',
        'fr': "Préparation"
    });
    
    static testRunning = () => lm({
        'de': 'Prüfung läuft',
        'en': 'Test running',
        'fr': "Examen en cours"
    });
    
    static correction = () => lm({
        'de': 'Korrektur',
        'en': 'Correction',
        'fr': "Correction"
    });
    
    static issueTest = () => lm({
        'de': 'Herausgabe',
        'en': 'Issue test',
        'fr': "Restitution"
    });
    
    static stateBack = () => lm({
        'de': 'Zustand zurück',
        'en': 'State back',
        'fr': "État précédent"
    });
    
    static stateForward = () => lm({
        'de': 'Zustand vor',
        'en': 'State forward',
        'fr': "État suivant"
    });
    
    static cantSetTestToState = (state: string) => lm({
        'de': 'Die Prüfung läuft schon. Sie kann nicht mehr in den Zustand ' + state + ' versetzt werden.',
        'en': "Test is already running, therefore it can't be set to state " + state + ".",
        'fr': "L'examen est déjà en cours. Il ne peut plus passer à l'état " + state + "."
    });
    
    static sureToStartTestAgain = () => lm({
        'de': 'Soll die Prüfung wirklich sofort erneut gestartet werden?',
        'en': 'Are you sure to start test again?',
        'fr': "Voulez-vous vraiment relancer l'examen immédiatement ?"
    });
    
    static sureToStartTest = () => lm({
        'de': 'Soll die Prüfung wirklich sofort gestartet werden?',
        'en': 'Are you sure to start test?',
        'fr': "Voulez-vous vraiment lancer l'examen immédiatement ?"
    });
    
    static actionsForSelectedTest = () => lm({
        'de': 'Aktionen für die ausgewählte Prüfung:',
        'en': 'Actions for selected test:',
        'fr': "Actions pour l'examen sélectionné :"
    });
    
    static printAll = () => lm({
        'de': 'Alle Arbeiten drucken...',
        'en': 'Print all student tests...',
        'fr': "Imprimer toutes les copies..."
    });
    
    static file = () => lm({
        'de': 'Datei: ',
        'en': 'File: ',
        'fr': "Fichier : "
    });
    
    static studentsFile = () => lm({
        'de': 'Datei der Schülerin/des Schülers:',
        'en': "Student's file",
        'fr': "Fichier de l'élève :"
    });
    
    static alterClassOnlyInStatePreparation = () => lm({
        'de': 'Die Klasse kann nur im Zustand "Vorbereitung" noch geändert werden.',
        'en': 'You can alter class only in state "Preparation".',
        'fr': "La classe ne peut être modifiée que dans l'état \"Préparation\"."
    });
    
    static alterTemplateWorkspaceOnlyInStatePreparation = () => lm({
        'de': 'Der Vorlagenworkspace kann nur im Zustand "Vorbereitung" noch geändert werden.',
        'en': 'You can alter template workspace only in state "Preparation".',
        'fr': "L'espace de travail modèle ne peut être modifié que dans l'état \"Préparation\"."
    });
    
    static noTestSelected = () => lm({
        'de': 'Keine Prüfung ausgewählt.',
        'en': 'No test selected.',
        'fr': "Aucun examen sélectionné."
    });
    
    static nextUpdatein = () => lm({
        'de': 'Nächstes Update in ',
        'en': 'Next update in ',
        'fr': "Prochaine mise à jour dans "
    });
    
    static error = () => lm({
        'de': 'Es ist ein Fehler aufgetreten: ',
        'en': 'Error: ',
        'fr': "Une erreur s'est produite : "
    });
    
    static importStudents = () => lm({
        'de': 'Schülerdatenimport',
        'en': 'Import students',
        'fr': "Importer des élèves"
    });

    static password = () => lm({
        'de': 'Passwort',
        'en': 'Password',
        'fr': "Mot de passe"
    });
    
    static step4Description = (klass: string) => lm({
        'de': `Die Schüler/innen wurden erfolgreich angelegt und der Klasse/den Klassen (ersatzweise: ${klass}) zugeordnet.
        Eine Liste der Zugangsdaten zum Ausdrucken erhalten Sie durch Klick auf den Button "Drucken...".
        `,
        'en': `Student accounts have been successfully created and moved to given class (default: ${klass}).
        Click "Print..." to get a list of credentials.`,
        'fr': `Les élèves ont été créés avec succès et affectés à leur(s) classe(s) (par défaut : ${klass}).\nCliquez sur le bouton "Imprimer..." pour obtenir une liste des identifiants.`
    });

    static step4Done = () => lm({
        'de': 'Schritt 4: Fertig!',
        'en': 'Step 4: Done!',
        'fr': "Étape 4 : terminé !"
    });
    
    static printDots = () => lm({
        'de': 'Drucken...',
        'en': 'Print...',
        'fr': "Imprimer..."
    });
    
    static sname = () => lm({
        'de': 'Name',
        'en': 'Name',
        'fr': "Nom"
    });
    
    static step3Description = (klass: string) => lm({
        'de': `Die Schüler/innen können jetzt angelegt und der Klasse ${klass} zugeordnet werden.`,
        'en': `Ready to create student accounts and connect them to class ${klass}.`,
        'fr': `Les élèves peuvent maintenant être créés et affectés à la classe ${klass}.`
    });

    static step3Heading = () => lm({
        'de': 'Schritt 3: Benutzer anlegen',
        'en': 'Step 3: Create users',
        'fr': "Étape 3 : créer les utilisateurs"
    });
    
    static back = () => lm({
        'de': 'Zurück',
        'en': 'Back',
        'fr': "Retour"
    });
    
    static createUsers = () => lm({
        'de': 'Benutzer anlegen',
        'en': 'Create users',
        'fr': "Créer les utilisateurs"
    });
    
    static waitForUserCreation = () => lm({
        'de': 'Die Benutzer werden angelegt. Bitte warten...',
        'en': 'Creating user accounts. Please wait...',
        'fr': "Création des utilisateurs. Veuillez patienter..."
    });

    static step2Description = () => lm({
        'de': `Bitte wählen Sie im Auswahlfeld die Klasse aus, in die die Schülerdaten importiert werden sollen, 
        für die in den Eingabedaten keine Klasse angegeben ist. Sie können die Daten in der Tabelle noch bearbeiten, bevor Sie sie zur Überprüfung (noch kein Import!) absenden.`,
        'en': `Please choose class to import users to if no class is specified in input data. You may edit user data in table left before its imported.`,
        'fr': "Veuillez choisir la classe dans laquelle importer les élèves pour lesquels aucune classe n'est indiquée dans les données. Vous pouvez encore modifier les données dans le tableau avant de les envoyer pour vérification (pas encore d'importation !)."
    });
    
    static step2heading = () => lm({
        'de': 'Schritt 2: Daten überprüfen',
        'en': 'Step 2: Check data',
        'fr': "Étape 2 : vérifier les données"
    });
        
    static checkingData = () => lm({
        'de': 'Daten überprüfen...',
        'en': 'Checking data...',
        'fr': "Vérification des données..."
    });
    
    static errorLog = () => lm({
        'de': 'Fehlerprotokoll',
        'en': 'Error log',
        'fr': "Journal des erreurs"
    });
    
    static step1description = () => lm({
        'de': `
        Zum Importieren wird eine Tabelle mit den Spalten Rufname, Familienname, Username, (optional:) Klasse und (ebenso optional:) Passwort benötigt,
        wobei die Daten in den Zellen jeweils mit Tab-Zeichen getrennt sind. Sie erhalten dieses Format beispielsweise,
        indem Sie eine Tabelle in Excel in die Zwischenablage kopieren. <br> Falls die erste Zeile Spaltenköpfe mit
        den korrekten Bezeichnern (Klasse, Rufname, Familienname, Username, Passwort) enthält, kümmert sich der Import-Algorithmus
        um die richtige Reihenfolge und blendet ggf. auch überflüssige Spalten aus. Falls eine Zeile kein Passwort enthält,
        setzt die Online-IDE ein Zufallspasswort.<br>
        Passwortregeln: Aus den Kategorien Kleinbuchstaben, Großbuchstaben, Ziffern und Sonderzeichen müssen mindestens drei
        in jedem Passwort vertreten sein. Die Mindestlänge beträgt 8 Zeichen.<br>
        Bitte fügen Sie den Inhalt der Tabelle per Copy-Paste in dieses Eingabefeld ein:`,
        'en': `To import student data you need a tab-separated table with colums FirstName, LastName, Username, Class (optional) and password(optional).<br>
        You get this format from Excel or other spreadsheet software by copying to clipboard.<br>
        Password rules: At least three of the following categories must be represented in each password: lowercase letters, uppercase letters, digits, and special characters. Minimum length is 8 characters.<br>
        Column order is arbitrary if you provide a first row with header-identifiers given above. Random passwords are generated for each student without one.<br>
        Please insert table in textfield below by copy/paste.`,
        'fr': `Pour l'importation, il faut un tableau avec les colonnes Rufname, Familienname, Username, Klasse (facultatif) et Passwort (facultatif), séparées par des tabulations. Vous obtenez ce format par exemple en copiant un tableau Excel dans le presse-papiers.<br>\nSi la première ligne contient les en-têtes de colonnes indiqués ci-dessus, l'ordre des colonnes est quelconque et les colonnes superflues sont ignorées. Si une ligne ne contient pas de mot de passe, l'IDE en génère un au hasard.<br>\nRègles pour les mots de passe : chaque mot de passe doit contenir au moins trois des catégories suivantes : minuscules, majuscules, chiffres et caractères spéciaux. La longueur minimale est de 8 caractères.<br>\nVeuillez coller le contenu du tableau dans ce champ de saisie :`
    });
    
    static step1heading = () => lm({
        'de': 'Schritt 1: Daten einlesen',
        'en': 'Step 1: Import data per copy/paste',
        'fr': "Étape 1 : lire les données"
    });
    
    static continue = () => lm({
        'de': 'Weiter',
        'en': 'Continue',
        'fr': "Continuer"
    });
    
    static usernamesAlreadyUsed = () => lm({
        'de': 'Diese Benutzernamen sind schon anderen Benutzern zugeordnet und können daher nicht verwendet werden:',
        'en': 'These usernames are already in use and are therefore not possible:',
        'fr': "Ces noms d'utilisateur sont déjà attribués et ne peuvent donc pas être utilisés :"
    });
    
    static testCantBeDeleted = () => lm({
        'de': `Die Prüfung läuft noch, sie kann daher nicht gelöscht werden.`,
        'en': `Test is still running, therefore it can't be deleted.`,
        'fr': "L'examen est encore en cours, il ne peut donc pas être supprimé."
    });
    
    static running = () => lm({
        'de': `läuft`,
        'en': `running`,
        'fr': "en cours"
    });

    static stopped = () => lm({
        'de': `angehalten`,
        'en': `stopped`,
        'fr': "arrêté"
    });
    
    static modeNormal = () => lm({
        'de': `Normal`,
        'en': `regular`,
        'fr': "Normal"
    });

    static modeManualOff = () => lm({
        'de': `Abwesend`,
        'en': `absent`,
        'fr': "Absent(e)"
    });

    static modeManualOn = () => lm({
        'de': `Verlängert`,
        'en': `extended`,
        'fr': "Prolongé"
    });
    
    static modeToText = (mode: string) => {
        switch(mode){
            case "normal": return AdminMessages.modeNormal();
            case "manualOff": return AdminMessages.modeManualOff();
            case "manualOn": return AdminMessages.modeManualOn();
            default: return AdminMessages.modeNormal();
        }
    }    
    
}