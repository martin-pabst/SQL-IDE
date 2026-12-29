import { lm } from "../../../../tools/language/LanguageManager";

export class GradingManagerMessages {
    static evaluation = () => lm({
        'de': 'Bewertung',
        'en': 'Evaluation',
        'fr': "Évaluation"
    });

    static points = () => lm({
        'de': 'Punkte',
        'en': 'Points',
        'fr': "Points"
    });

    static grade = () => lm({
        'de': 'Note',
        'en': 'Grade',
        'fr': "Note"
    });

    static attendance = () => lm({
        'de': 'Anwesend',
        'en': 'Attendance',
        'fr': "Présent(e)"
    });

    static yes = () => lm({
        'de': `Ja`,
        'en': `yes`,
        'fr': "Oui"
    });

    static no = () => lm({
        'de': `Nein`,
        'en': `no`,
        'fr': "Non"
    });
    
    

    static remark = () => lm({
        'de': 'Bemerkung',
        'en': 'Remark',
        'fr': "Remarque"
    });

}
