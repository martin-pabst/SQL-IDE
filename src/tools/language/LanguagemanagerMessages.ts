import { lm } from "./LanguageManager";

export class LanguageManagerMessages {
    /** @param languageId the language which has just been chosen, it isn't active yet */
    static alertMessage = (languageId: string) => lm({
        'de': 'Sie müssen sich aus- und wiedereinloggen, damit die gewählte Sprache aktiv wird.',
        'en': 'You have to logout/login to activate the selected language.',
        'fr': "Vous devez vous déconnecter puis vous reconnecter pour activer la langue choisie."
    }, languageId);
    
}
