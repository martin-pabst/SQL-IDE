import { lm, type TranslatedText } from "./LanguageManager";

/**
 * Texts of index.html. The html file contains the German texts, elements refer to the texts in here with attributes:
 *   data-lm="key"               content (html) of the element
 *   data-lm-title="key"         attribute title
 *   data-lm-placeholder="key"   attribute placeholder
 */
const staticTexts: Record<string, TranslatedText> = {
    username: () => lm({ "de": "Benutzername", "en": "Username", "fr": "Nom d'utilisateur" }),
    password: () => lm({ "de": "Passwort", "en": "Password", "fr": "Mot de passe" }),
    login: () => lm({ "de": "Login", "en": "Login", "fr": "Connexion" }),
    videoTutorials: () => lm({ "de": "Video-Tutorials zur SQL-IDE", "en": "Video tutorials for the SQL-IDE", "fr": "Tutoriels vidéo sur la SQL-IDE" }),
    testLogins: () => lm({ "de": "Interesse?<br>(Test-)logins für Schulen", "en": "Interested?<br>(Test) logins for schools", "fr": "Intéressé ?<br>Accès (de test) pour les écoles" }),
    javaIDE: () => lm({ "de": "Hier geht's zur Java-IDE", "en": "Go to the Java IDE", "fr": "Vers l'IDE Java" }),
    sqlTutorial: () => lm({ "de": "Interaktives SQL-Tutorial", "en": "Interactive SQL tutorial", "fr": "Tutoriel SQL interactif" }),
    embeddedIDE: () => lm({ "de": "Embedded<br> SQL-IDE - auch für deine Homepage!", "en": "Embedded<br> SQL-IDE - for your homepage, too!", "fr": "SQL-IDE<br> intégrée - aussi pour votre site web !" }),
    moodle: () => lm({ "de": "SQL üben innerhalb von Moodle-/Mebis-Kursen", "en": "Practise SQL inside Moodle/Mebis courses", "fr": "S'exercer au SQL dans les cours Moodle/Mebis" }),
    privacyPolicy: () => lm({ "de": "Datenschutzerklärung", "en": "Privacy policy", "fr": "Politique de confidentialité" }),
    imprint: () => lm({ "de": "Impressum", "en": "Legal notice", "fr": "Mentions légales" }),
    chooseLanguage: () => lm({ "de": "Auswahl der Sprache", "en": "Choose language", "fr": "Choix de la langue" }),
    userSettings: () => lm({ "de": "Benutzereinstellungen", "en": "User settings", "fr": "Paramètres utilisateur" }),
    logout: () => lm({ "de": "Logout", "en": "Logout", "fr": "Déconnexion" }),
    enlargeToWindow: () => lm({ "de": "Auf Fenstergröße vergrößern", "en": "Enlarge to window size", "fr": "Agrandir à la taille de la fenêtre" })
}

export function translateStaticTexts(root: HTMLElement) {
    let translate = (attribute: string, setText: (element: Element, text: string) => void) =>
        root.querySelectorAll(`[${attribute}]`).forEach(element =>
            setText(element, staticTexts[element.getAttribute(attribute)]()));

    translate("data-lm", (element, text) => element.innerHTML = text);
    translate("data-lm-title", (element, text) => element.setAttribute("title", text));
    translate("data-lm-placeholder", (element, text) => element.setAttribute("placeholder", text));
}
