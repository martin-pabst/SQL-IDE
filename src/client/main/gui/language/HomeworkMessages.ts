import { lm } from "../../../../tools/language/LanguageManager";

/** texts of the tab "homework" and of the dialog to distribute a workspace to students */
export class HomeworkMessages {

    static homework = () => lm({ "de": "Hausaufgaben", "en": "Homework", "fr": "Devoirs" });
    static normalView = () => lm({ "de": "Normalansicht", "en": "Normal view", "fr": "Affichage normal" });
    static showCorrections = () => lm({ "de": "Korrekturen zeigen", "en": "Show corrections", "fr": "Afficher les corrections" });
    static submissionDays = () => lm({ "de": "Abgabetage:", "en": "Submission days:", "fr": "Jours de remise :" });
    static submittedFiles = () => lm({ "de": "Abgegebene Dateien:", "en": "Submitted files:", "fr": "Fichiers rendus :" });
    static workspace = () => lm({ "de": "Workspace", "en": "Workspace", "fr": "Espace de travail" });
    static file = () => lm({ "de": "Datei", "en": "file", "fr": "fichier" });
    static submitted = () => lm({ "de": "Abgabe:", "en": "submitted:", "fr": "remis le :" });

    // ---------------------------------------------------------------- distribute to students
    static distributeHeading = () => lm({
        "de": "Austeilen eines Workspace an einzelne Schüler/innen",
        "en": "Distribute a workspace to individual students",
        "fr": "Distribuer un espace de travail à certains élèves"
    });
    static filterList = () => lm({ "de": "Liste filtern:", "en": "Filter list:", "fr": "Filtrer la liste :" });
    static cancel = () => lm({ "de": "Abbrechen", "en": "Cancel", "fr": "Annuler" });
    static distribute = () => lm({ "de": "Austeilen", "en": "Distribute", "fr": "Distribuer" });

    static studentsSelected = (count: number) => lm({
        "de": `${count} Schüler/inn/en selektiert`,
        "en": `${count} ${count == 1 ? "student" : "students"} selected`,
        "fr": `${count} ${count == 1 ? "élève sélectionné(e)" : "élèves sélectionné(e)s"}`
    });

    static workspaceDistributed = (workspace: string, studentCount: number, seconds: number) => lm({
        "de": `Der Workspace ${workspace} wurde an ${studentCount} Schüler/innen ausgeteilt. Er wird in maximal ${seconds} s bei jedem Schüler ankommen.`,
        "en": `Workspace ${workspace} has been distributed to ${studentCount} ${studentCount == 1 ? "student" : "students"}. It will reach each of them within ${seconds} s.`,
        "fr": `L'espace de travail ${workspace} a été distribué à ${studentCount} ${studentCount == 1 ? "élève" : "élèves"}. Il arrivera chez chacun d'eux en ${seconds} s au maximum.`
    });

}
