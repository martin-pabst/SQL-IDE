import { lm } from "../../../../tools/language/LanguageManager";

export class TeacherExplorerMessages {
    static students = () => lm({
        'de': 'Schüler/-innen',
        'en': 'Students',
        'fr': "Élèves"
    });

    static classes = () => lm({
        'de': 'Klassen',
        'en': 'Classes',
        'fr': "Classes"
    });

    static tests = () => lm({
        'de': 'Prüfungen',
        'en': 'Tests',
        'fr': "Examens"
    });

    static createNewTest = () => lm({
        'de': 'Prüfungen verwalten',
        'en': 'Manage tests',
        'fr': "Gérer les examens"
    });

    static testIsInState = (state: string) => lm({
        'de': 'Die Prüfung befindet sich im Zustand "' + state + ", daher kann noch keine Schülerliste zur Korrektur angezeigt werden." +
            "\nKlicken Sie auf das Zahnrad rechts oberhalb der Prüfungsliste, um zur Prüfungsverwaltung zu gelangen. Dort können Sie den Zustand der Prüfung ändern.",
        'en': 'This test is in state "' + state + ", therefore a list of participating students cannot be displayed yet." +
            "\nClick on the cogwheel right above this list of tests to go to test administration. There you can manage each tests state.",
        'fr': "L'examen est dans l'état \"" + state + "\", la liste des élèves ne peut donc pas encore être affichée pour la correction." +
            "\nCliquez sur la roue dentée en haut à droite de la liste des examens pour accéder à la gestion des examens. Vous pouvez y modifier l'état de l'examen.",
    });

    static noFile = () => lm({
        'de': 'Keine Datei vorhanden',
        'en': 'No file',
        'fr': "Aucun fichier"
    });

}
