import { lm } from "../../tools/language/LanguageManager";

export class CommunicationMessages {
    static doubleLoginDuringPruefung = () => lm({
        'de': `Logout wegen Doppellogin während einer Prüfung.`,
        'en': `Logout due to double login during a test.`,
        'fr': `Déconnexion en raison d'une double connexion pendant un examen.`,
    });

    static notLoggedIn = () => lm({
        'de': `Nicht eingeloggt.`,
        'en': `Not logged in.`,
        'fr': `Non connecté.`,
    });

    static errorProcessingRequest = () => lm({
        'de': `Fehler bei der Bearbeitung der Anfrage`,
        'en': `Error processing the request`,
        'fr': `Erreur lors du traitement de la requête`,
    });

    static serverNotReachable = () => lm({
        'de': `Server nicht erreichbar.`,
        'en': `Server not reachable.`,
        'fr': `Serveur injoignable.`,
    });

    static errorTransferringData = () => lm({
        'de': `Fehler beim Übertragen der Daten.`,
        'en': `Error transferring the data.`,
        'fr': `Erreur lors du transfert des données.`,
    });

    static errorOccurred = (error: any) => lm({
        'de': `Es ist ein Fehler aufgetreten: ${error}`,
        'en': `An error occurred: ${error}`,
        'fr': `Une erreur s'est produite : ${error}`,
    });

    static networkError = () => lm({
        'de': `Netzwerkfehler!`,
        'en': `Network error!`,
        'fr': `Erreur réseau !`,
    });

    static networkErrorWithMessage = (message: string) => lm({
        'de': `Netzwerkfehler: ${message}`,
        'en': `Network error: ${message}`,
        'fr': `Erreur réseau : ${message}`,
    });

    static errorWhenSavingLastTime = () => lm({
        'de': `Fehler beim letzten Speichervorgang -> Werd's wieder versuchen`,
        'en': `Error when saving last time -> will try again`,
        'fr': `Erreur lors du dernier enregistrement -> nouvelle tentative à venir`,
    });

    static secondsTillNextSave = (seconds: number) => lm({
        'de': `${seconds} Sekunden bis zum nächsten Speichern`,
        'en': `${seconds} seconds until next save`,
        'fr': `${seconds} secondes avant le prochain enregistrement`,
    });

    static notPossibleForTestuser = () => lm({
        'de': `Diese Aktion ist für den Testuser nicht möglich.`,
        'en': `This action is not possible for the test user.`,
        'fr': `Cette action n'est pas possible pour l'utilisateur de test.`,
    });

    static couldNotLoadTemplate = () => lm({
        'de': `Konnte das Template nicht laden.`,
        'en': `Could not load the template.`,
        'fr': `Impossible de charger le modèle.`,
    });

    static workspacesReceived = (workspaceNames: string[]) => {
        let names = workspaceNames.join(", ");
        return workspaceNames.length > 1 ? lm({
            'de': `Folgende Workspaces hat Deine Lehrkraft Dir gesendet: ${names}`,
            'en': `Your teacher has sent you the following workspaces: ${names}`,
            'fr': `Votre enseignant(e) vous a envoyé les espaces de travail suivants : ${names}`,
        }) : lm({
            'de': `Folgenden Workspace hat Deine Lehrkraft Dir gesendet: ${names}`,
            'en': `Your teacher has sent you the following workspace: ${names}`,
            'fr': `Votre enseignant(e) vous a envoyé l'espace de travail suivant : ${names}`,
        });
    }

    // ---------------------------------------------------------------- states of a test
    static testPreparing = () => lm({ 'de': `Vorbereitung`, 'en': `Preparation`, 'fr': `Préparation` });
    static testRunning = () => lm({ 'de': `Prüfung läuft`, 'en': `Test running`, 'fr': `Examen en cours` });
    static testCorrecting = () => lm({ 'de': `Korrektur`, 'en': `Correction`, 'fr': `Correction` });
    static testOpening = () => lm({ 'de': `Herausgabe`, 'en': `Issue test`, 'fr': `Restitution` });

}
