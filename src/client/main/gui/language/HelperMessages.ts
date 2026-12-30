import { lm } from "../../../../tools/language/LanguageManager";

/** texts (html) of the helper box, see class Helper */
export class HelperMessages {

    static newDatabase = () => lm({
        "de": `Es gibt noch keine Datenbank. <br> Nutzen Sie den Button
            <span class='img_add-database jo_inline-image'></span> um eine Datenbank anzulegen.`,
        "en": `There is no database yet. <br> Use the button
            <span class='img_add-database jo_inline-image'></span> to create one.`,
        "fr": `Il n'y a pas encore de base de données. <br> Utilisez le bouton
            <span class='img_add-database jo_inline-image'></span> pour en créer une.`
    });

    /** bubble above tab Write History, shown when the rollback button of tab Edit tables is clicked */
    static rollbackInHistory = () => lm({
        "de": "Rollback ist in der Write-History möglich.<br><br>",
        "en": "Rollback is possible in the Write History.<br><br>",
        "fr": "Le rollback est possible dans l'historique d'écriture.<br><br>"
    });

    static newSQLFile = () => lm({
        "de": `Es gibt noch keine Datei mit SQL-Anweisungen. <br> Nutzen Sie den Button
            <span class='img_add-file jo_inline-image'></span> um eine neue Datei anzulegen.`,
        "en": `There is no file with SQL statements yet. <br> Use the button
            <span class='img_add-file jo_inline-image'></span> to create a new file.`,
        "fr": `Il n'y a pas encore de fichier contenant des instructions SQL. <br> Utilisez le bouton
            <span class='img_add-file jo_inline-image'></span> pour créer un nouveau fichier.`
    });

    static homeButton = () => lm({
        "de": "Mit dem Home-Button <span class='img_home jo_inline-image'></span> können Sie wieder zu Ihren eigenen Workspaces wechseln.",
        "en": "Use the home button <span class='img_home jo_inline-image'></span> to get back to your own workspaces.",
        "fr": "Le bouton d'accueil <span class='img_home jo_inline-image'></span> vous permet de revenir à vos propres espaces de travail."
    });

    static playButton = () => lm({
        "de": `Mit dem "Start-Button"
            (<span class='img_start jo_inline-image'></span>)
            oder der Tastenkombination &lt;Strg&gt;&nbsp;+&nbsp;&lt;Enter&gt;
            wird die Anweisung ausgeführt, in der der Cursor gerade steht.
            <br> Wollen Sie mehrere Anweisungen hintereinander ausführen, so markieren
            Sie alle Anweisungen und klicken Sie dann auf <span class='img_start jo_inline-image'></span>
            oder drücken Sie &lt;Strg&gt;&nbsp;+&nbsp;&lt;Enter&gt;.`,
        "en": `The start button
            (<span class='img_start jo_inline-image'></span>)
            or the key combination &lt;Ctrl&gt;&nbsp;+&nbsp;&lt;Enter&gt;
            executes the statement at the cursor position.
            <br> To execute several statements one after the other, select all of them
            and then click <span class='img_start jo_inline-image'></span>
            or press &lt;Ctrl&gt;&nbsp;+&nbsp;&lt;Enter&gt;.`,
        "fr": `Le bouton de démarrage
            (<span class='img_start jo_inline-image'></span>)
            ou la combinaison de touches &lt;Ctrl&gt;&nbsp;+&nbsp;&lt;Entrée&gt;
            exécute l'instruction dans laquelle se trouve le curseur.
            <br> Pour exécuter plusieurs instructions à la suite, sélectionnez-les toutes
            puis cliquez sur <span class='img_start jo_inline-image'></span>
            ou appuyez sur &lt;Ctrl&gt;&nbsp;+&nbsp;&lt;Entrée&gt;.`
    });

    static console = () => lm({
        "de": `Hier können Sie Anweisungen oder Terme eingeben, die nach Bestätigung mit der Enter-Taste ausgeführt/ausgewertet werden. Das Ergebnis sehen Sie im Bereich über der Eingabezeile. <br>
            Falls das Programm gerade pausiert (z.B. bei Ausführung in Einzelschritten) können Sie auch auf die Variablen des aktuellen Sichtbarkeitsbereiches zugreifen.`,
        "en": `Here you can enter statements or terms which are executed/evaluated when you press the enter key. The result is shown in the area above the input line. <br>
            If the program is paused (e.g. when executing step by step) you can also access the variables of the current scope.`,
        "fr": `Vous pouvez saisir ici des instructions ou des expressions qui sont exécutées/évaluées lorsque vous appuyez sur la touche Entrée. Le résultat s'affiche dans la zone au-dessus de la ligne de saisie. <br>
            Si le programme est en pause (par exemple lors d'une exécution pas à pas), vous pouvez aussi accéder aux variables de la portée actuelle.`
    });

}
