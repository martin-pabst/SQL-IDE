import { lm } from "../../../../tools/language/LanguageManager";

export class UserMenuMessages {
    static changePassword = () => lm({
        'de': 'Passwort ändern',
        'en': 'Change password',
        'fr': "Changer le mot de passe"
    });

    static changePasswordDescription = () => lm({
        'de': "Bitte geben Sie Ihr bisheriges Passwort und darunter zweimal Ihr neues Passwort ein.\nDas Passwort muss mindestens 8 Zeichen lang sein und sowohl Buchstaben als auch Zahlen oder Sonderzeichen enthalten.",
        'en': 'Please input your old password and your new one (two times).\nYour password has to be at least 8 characters long and must contain letters, digits and special chars.',
        'fr': "Veuillez saisir votre mot de passe actuel puis deux fois votre nouveau mot de passe.\nLe mot de passe doit comporter au moins 8 caractères et contenir des lettres ainsi que des chiffres ou des caractères spéciaux."
    });

    static oldPassword = () => lm({
        'de': 'Altes Passwort',
        'en': 'Old password',
        'fr': "Ancien mot de passe"
    });

    static newPassword = () => lm({
        'de': 'Neues Passwort',
        'en': 'New password',
        'fr': "Nouveau mot de passe"
    });

    static repeatNewPassword = () => lm({
        'de': 'Neues Passwort wiederholen',
        'en': 'Repeat new password',
        'fr': "Répéter le nouveau mot de passe"
    });

    static close = () => lm({
        'de': 'Schließen',
        'en': 'Close',
        'fr': "Fermer"
    });

    static pleaseWait = () => lm({
        'de': 'Bitte warten...',
        'en': 'Please wait...',
        'fr': "Veuillez patienter..."
    });

    static passwordsDontMatch = () => lm({
        'de': 'Die zwei eingegebenen neuen Passwörter stimmen nicht überein.',
        'en': "New passwords don't match.",
        'fr': "Les deux nouveaux mots de passe ne correspondent pas."
    });

    static settingPasswordSuccessful = () => lm({
        'de': 'Das Passwort wurde erfolgreich geändert.',
        'en': 'Setting new password was successful.',
        'fr': "Le mot de passe a été modifié avec succès."
    });


}
