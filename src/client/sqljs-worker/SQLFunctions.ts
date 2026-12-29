/**
 * Functions with the names and the behaviour of MySQL. The IDE needs them to calculate sums of time values
 * (see QueryResolver). All functions of this file are part of stored statements (e.g. create view), so they must not be removed.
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

/** @returns [year, month, day, hour, minute, second] or null if text is neither a date nor a timestamp */
function parseTimestamp(text: any): number[] | null {
    let match = typeof text == "string" ? text.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/) : null;
    if (match == null || Number(match[2]) < 1 || Number(match[2]) > 12 || Number(match[3]) < 1 || Number(match[3]) > 31) return null;
    return match.slice(1, 7).map(part => Number(part ?? 0));
}

/** Functions of MySQL which SQLite doesn't have. As in MySQL the result is null if a parameter is null. */
export function registerDateFunctions(db: any) {

    ["year", "month", "day"].forEach((name, i) => {
        db.create_function(name, function (date) {
            return parseTimestamp(date)?.[i] ?? null;
        });
    });

    ["hour", "minute", "second"].forEach((name, i) => {
        db.create_function(name, function (time) {
            let match = typeof time == "string" ? time.match(/^(\d+):(\d{2})(?::(\d{2}))?/) : null;
            if (match != null) return Number(match[i + 1] ?? 0);
            return parseTimestamp(time)?.[i + 3] ?? null;
        });
    });

    let getDays = (date: any): number | null => {
        let parts = parseTimestamp(date);
        return parts == null ? null : Math.round(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
    }

    /** a - b in days */
    db.create_function("datediff", function (a, b) {
        let daysA = getDays(a);
        let daysB = getDays(b);
        return daysA == null || daysB == null ? null : daysA - daysB;
    });

    // January 1st 1970 was a thursday
    let modulo = (a: number, b: number) => ((a % b) + b) % b;

    /** monday: 0, ..., sunday: 6 */
    db.create_function("weekday", function (date) {
        let days = getDays(date);
        return days == null ? null : modulo(days + 3, 7);
    });

    /** sunday: 1, ..., saturday: 7 */
    db.create_function("dayofweek", function (date) {
        let days = getDays(date);
        return days == null ? null : modulo(days + 4, 7) + 1;
    });
}

/** Functions of MySQL which SQLite doesn't have. As in MySQL the result is null if a parameter is null. */
export function registerTextFunctions(db: any) {
    const maxLength = 1000000;

    let toCharacters = (text: any): string[] => Array.from("" + text);

    let pad = (text: any, length: any, fill: any, isLeft: boolean): string | null => {
        if (text == null || length == null || fill == null || length < 0 || length > maxLength) return null;
        let characters = toCharacters(text);
        let fillCharacters = toCharacters(fill);
        if (characters.length >= length) return characters.slice(0, length).join("");
        if (fillCharacters.length == 0) return "";
        let padding: string[] = [];
        while (padding.length < length - characters.length) padding.push(fillCharacters[padding.length % fillCharacters.length]);
        return (isLeft ? padding.concat(characters) : characters.concat(padding)).join("");
    }

    db.create_function("left", function (text, count) {
        if (text == null || count == null) return null;
        return toCharacters(text).slice(0, Math.max(count, 0)).join("");
    });

    db.create_function("right", function (text, count) {
        if (text == null || count == null) return null;
        return count <= 0 ? "" : toCharacters(text).slice(-count).join("");
    });

    db.create_function("position", function (search, text) {
        if (search == null || text == null) return null;
        let index = ("" + text).toLowerCase().indexOf(("" + search).toLowerCase());
        return index < 0 ? 0 : toCharacters(("" + text).substring(0, index)).length + 1;
    });

    db.create_function("reverse", function (text) {
        return text == null ? null : toCharacters(text).reverse().join("");
    });

    db.create_function("repeat", function (text, count) {
        if (text == null || count == null || ("" + text).length * count > maxLength) return null;
        return ("" + text).repeat(Math.max(count, 0));
    });

    db.create_function("lpad", function (text, length, fill) {
        return pad(text, length, fill, true);
    });

    db.create_function("rpad", function (text, length, fill) {
        return pad(text, length, fill, false);
    });

    /** round towards 0 */
    db.create_function("truncate", function (x, digits) {
        if (x == null || digits == null) return null;
        let factor = Math.pow(10, digits);
        return Math.trunc(Number((x * factor).toPrecision(15))) / factor;
    });
}
