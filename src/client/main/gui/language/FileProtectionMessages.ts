import { lm } from "../../../../tools/language/LanguageManager.js";
import type { FileProtection } from "../../../communication/Data.js";

export class FileProtectionMessages {

    static #state = (protection: FileProtection) => {
        switch (protection) {
            case "w": return lm({ "de": "schreibgeschützt", "en": "write-protected" });
            case "r": return lm({ "de": "lesegeschützt", "en": "read-protected" });
            default: return lm({ "de": "nicht geschützt", "en": "not protected" });
        }
    }

    static tooltipOwnWorkspace = (protection: FileProtection) => {
        switch (protection) {
            case "w": return lm({
                "de": "Falls diese Datei für Schüler kopiert wird, kann die Kopie von diesen angesehen, aber nicht bearbeitet werden.",
                "en": "If this file is copied for students, they can view the copy, but not edit it."
            });
            case "r": return lm({
                "de": "Falls diese Datei für Schüler kopiert wird, kann die Kopie von diesen nicht gesehen werden.",
                "en": "If this file is copied for students, they can't see the copy."
            });
            default: return lm({
                "de": "Falls diese Datei für Schüler kopiert wird, kann die Kopie von diesen bearbeitet werden.",
                "en": "If this file is copied for students, they can edit the copy."
            });
        }
    }

    static tooltipWorkspaceOfStudent = (protection: FileProtection) => {
        switch (protection) {
            case "w": return lm({
                "de": "Der Schüler/die Schülerin kann diese Datei ansehen, aber nicht bearbeiten.",
                "en": "The student can view this file, but not edit it."
            });
            case "r": return lm({
                "de": "Der Schüler/die Schülerin kann diese Datei nicht sehen.",
                "en": "The student can't see this file."
            });
            default: return lm({
                "de": "Der Schüler/die Schülerin kann diese Datei bearbeiten.",
                "en": "The student can edit this file."
            });
        }
    }

    static tooltipForStudent = () => lm({
        "de": "Diese Datei kann von Schüler/-innen nicht bearbeitet werden.",
        "en": "Students can't edit this file."
    });

    static couldNotChangeProtection = () => lm({
        "de": "Der Schutz der Datei konnte nicht geändert werden.",
        "en": "The protection of the file couldn't be changed."
    });

    static transferToCopies = () => lm({
        "de": "Schutz auf bereits ausgeteilte Kopien übertragen...",
        "en": "Apply protection to copies already distributed..."
    });

    static confirmTransferToCopies = (filename: string, protection: FileProtection) => lm({
        "de": `Alle Kopien der Datei "${filename}" in Workspaces Ihrer Schüler/-innen erhalten den Zustand "${FileProtectionMessages.#state(protection)}". Das betrifft auch Kopien in Prüfungen.

Möchten Sie fortfahren?`,
        "en": `All copies of file "${filename}" in workspaces of your students will be ${FileProtectionMessages.#state(protection)}. This includes copies in exams.

Do you want to continue?`
    });

    static transferredToCopies = (count: number) => lm({
        "de": count == 0 ? "Es musste keine Kopie geändert werden."
            : count == 1 ? "Der Schutz einer Kopie wurde geändert." : `Der Schutz von ${count} Kopien wurde geändert.`,
        "en": count == 0 ? "There was no copy to change."
            : count == 1 ? "The protection of one copy has been changed." : `The protection of ${count} copies has been changed.`
    });

    static fileIsLocked = () => lm({
        "de": "Diese Datei ist geschützt und kann daher nicht gelöscht, umbenannt oder verschoben werden.",
        "en": "This file is protected and therefore can't be deleted, renamed or moved."
    });

    static folderIsLocked = () => lm({
        "de": "Der Ordner enthält geschützte Dateien und kann daher nicht gelöscht, umbenannt oder verschoben werden.",
        "en": "The folder contains protected files and therefore can't be deleted, renamed or moved."
    });

    static helperText = () => lm({
        "de": `Das Schloss-Icon gibt an, ob Kopien der Datei geschützt sein werden, wenn die Datei an Schüler/-innen ausgeteilt wird, etwa beim Austeilen eines Workspace oder beim Starten einer Prüfung.<br>
        <i class="joe_fileProtection_helperIcon img_lock-open"></i>: Schüler/-innen können die Datei verändern oder löschen.<br>
        <i class="joe_fileProtection_helperIcon img_lock-write"></i>: Schüler/-innen können die Datei weder bearbeiten noch löschen.<br>
        <i class="joe_fileProtection_helperIcon img_lock-read-write"></i>: Schüler/-innen können die Datei nicht sehen. Technisch versierte Schüler/-innen können den Inhalt aber mit den Entwicklertools des Browsers finden.`,
        "en": `The lock icon shows whether copies of the file will be protected when the file is given to students, e.g. when you distribute a workspace or start an exam.<br>
        <i class="joe_fileProtection_helperIcon img_lock-open"></i>: Students can change or delete the file.<br>
        <i class="joe_fileProtection_helperIcon img_lock-write"></i>: Students can neither edit nor delete the file.<br>
        <i class="joe_fileProtection_helperIcon img_lock-read-write"></i>: Students can't see the file. However, students with technical skills can find its content with the browser's developer tools.`
    });

}
