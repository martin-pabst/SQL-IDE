/**
 * Functions with the names and the behaviour of MySQL. The IDE needs them to calculate sums of time values
 * (see TimeSumTranslator). They are part of stored statements (e.g. create view), so they must not be removed.
 */
export function registerTimeFunctions(db: any) {

    db.create_function("time_to_sec", function (time) {
        // Sums of time values may have more than 24 hours.
        let match = typeof time == "string" ? time.match(/^(\d+):([0-5]\d)(?::([0-5]\d))?$/) : null;
        if (match == null) return null;
        return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] ?? 0);
    });

    db.create_function("sec_to_time", function (seconds) {
        if (seconds == null) return null;
        let twoDigits = (n: number) => ("" + n).padStart(2, "0");
        return twoDigits(Math.floor(seconds / 3600)) + ":" + twoDigits(Math.floor(seconds / 60) % 60) + ":" + twoDigits(Math.floor(seconds % 60));
    });
}
