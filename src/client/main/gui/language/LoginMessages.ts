import { lm } from "../../../../tools/language/LanguageManager";

export class LoginMessages {
    static pleaseWaitWhileSaving = () => lm({
        'de': 'Bitte warten, der letzte Bearbeitungsstand wird noch gespeichert ...',
        'en': 'Saving last edits -> please wait ...',
        'fr': "Veuillez patienter, enregistrement des dernières modifications ..."
    });
    
    static wrongUsernameOrPassword = () => lm({
        'de': 'Fehler: Benutzername und/oder Passwort ist falsch.',
        'en': 'Error: Wrong username and/or password.',
        'fr': "Erreur : nom d'utilisateur et/ou mot de passe incorrect."
    });

    static secondLoginDuringTest = () => lm({
        'de': 'Während einer laufenden Prüfung wurde ein zweiter Login mit dem gleichen Benutzer durchgeführt. Du wurdest ausgeloggt.',
        'en': 'A second login with the same user happened during a running test. You have been logged out.',
        'fr': "Une deuxième connexion avec le même utilisateur a eu lieu pendant un examen. Vous avez été déconnecté(e)."
    });

    static penaltyTime = (penaltyTimeInSeconds: number) => lm({
        'de': `Fehler: Sie haben einen/mehrere falsche Login-Versuche unternommen. Bitte warten Sie ${penaltyTimeInSeconds} Sekunden, bevor Sie es erneut versuchen.`,
        'en': `Error: You have made one/several failed login attempts. Please wait ${penaltyTimeInSeconds} seconds before trying again.`,
        'fr': `Erreur : une ou plusieurs tentatives de connexion ont échoué. Veuillez patienter ${penaltyTimeInSeconds} secondes avant de réessayer.`
    });
    
    static pleaseWait = () => lm({
        'de': 'Bitte warten ...',
        'en': 'Please wait ...',
        'fr': "Veuillez patienter ..."
    });
    
    static loginFailed = () => lm({
        'de': 'Login gescheitert: ',
        'en': 'Login failed: ',
        'fr': "Échec de la connexion : "
    });
    
    static done = () => lm({
        'de': 'fertig!',
        'en': 'Done!',
        'fr': "terminé !"
    });
    
    static webGLNotSupported = () => lm({
        'de': "Von diesem Browser wird WebGL nicht unterstützt. Es kann daher sein, dass die Grafikfunktionen der Online-IDE nicht oder nur eingeschränkt funktionieren. Bitte verwenden Sie einen aktuellen Browser wie Chrome, Firefox, Edge oder Safari.",
        'en': 'WebGL is not supported by this browser. Therefore, the graphics functions of the online IDE may not work or only work to a limited extent. Please use a modern browser such as Chrome, Firefox, Edge or Safari.',
        'fr': "Ce navigateur ne prend pas en charge WebGL. Il est donc possible que les fonctions graphiques de l'IDE en ligne ne fonctionnent pas ou seulement partiellement. Veuillez utiliser un navigateur récent comme Chrome, Firefox, Edge ou Safari."
    });

}