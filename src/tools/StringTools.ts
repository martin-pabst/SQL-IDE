export function hash(s: string){
    let hash: number = 0;
    let chr: number;
    for (let i = 0; i < s.length; i++) {
      chr   = s.charCodeAt(i);
      hash  = ((hash << 5) - hash) + chr;
      hash |= 0; // Convert to 32bit integer
    }
    return hash;
}

export function escapeHtml(unsafe: string): string {
  return unsafe
      .replace(/['"]+/g, '')
       .replace(/&/g, "&amp;")
       .replace(/</g, "&lt;")
       .replace(/>/g, "&gt;")
       .replace(/"/g, "&quot;")
       .replace(/'/g, "&#039;");
}

/**
 * Messages of the compiler contain text of the user's program, but also <br> and <b> to format hints. All other characters are
 * escaped, so nobody can execute scripts in the browser of someone who opens the program (e.g. of a teacher).
 */
export function messageToHtml(message: string): string {
  return message.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/&lt;(br|b|\/b)&gt;/g, "<$1>");
}

/** see messageToHtml */
export function messageToText(message: string): string {
  return message.replace(/<br>/g, "\n").replace(/<\/?b>/g, "");
}

export function dateToString(date: Date): string{
  return `${twoDez(date.getDate())}.${twoDez(date.getMonth() + 1)}.${date.getFullYear()}, ${twoDez(date.getHours())}:${twoDez(date.getMinutes())}`;
}

export function dateToStringWithoutTime(date: Date): string{
  return `${twoDez(date.getDate())}.${twoDez(date.getMonth())}.${date.getFullYear()}`;
}

function twoDez(z: number):string {
  if(z < 10) return "0" + z;
  return "" + z;
}

export function stringToDate(text: string): Date {

  let match = text.match(/^(\d{2})\.(\d{2})\.(\d{4}), (\d{2}):(\d{2})$/);

  let date: Date = new Date(Number.parseInt(match[3]), Number.parseInt(match[2]), Number.parseInt(match[1]), Number.parseInt(match[4]), Number.parseInt(match[5]) );

  return date;
}

export function stringWrap(s: string, length: number ): string{
  return s.replace(
    new RegExp(`(?![^\\n]{1,${length}}$)([^\\n]{1,${length}})\\s`, 'g'), '$1\n'
  );
} 

export function formatAsJavadocComment(s: string, indent: number|string = ""): string {
  let indentString = "";

  if(typeof indent == "string"){
    indentString = indent;
  } else {
    for(let i = 0; i < indent; i++){
      indentString += " ";
    }
  }

  s = stringWrap(s, 60);
  if(s.length > 0) s = "\n" + s;
  s = indentString + "/**" + s.replace(/\n/g, "\n" + indentString + " * ") + "\n" + indentString + " */";
  return s;
}


export function isDate(inputText: string) {

      if (inputText == null || typeof inputText != 'string') return false;

      // var dateformat = /^(0?[1-9]|[12][0-9]|3[01])[\/\-](0?[1-9]|1[012])[\/\-]\d{4}$/;
      var dateformat = /^\d{4}[\/\-](0?[1-9]|1[012])[\/\-](0?[1-9]|[12][0-9]|3[01])$/;
      // Match the date format through regular expression
      if (inputText.match(dateformat)) {
          //Test which separator is used '/' or '-'
          var opera1 = inputText.split('/');
          var opera2 = inputText.split('-');
          var lopera1 = opera1.length;
          var lopera2 = opera2.length;
          // Extract the string into month, date and year
          if (lopera1 > 1) {
              var pdate = inputText.split('/');
          }
          else if (lopera2 > 1) {
              var pdate = inputText.split('-');
          }
          if (pdate.length != 3) return false;
          var dd = parseInt(pdate[2]);
          var mm = parseInt(pdate[1]);
          var yy = parseInt(pdate[0]);
          // Create list of days of a month [assume there is no leap year by default]
          var ListofDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
          if (mm == 1 || mm > 2) {
              if (dd > ListofDays[mm - 1]) {
                  return false;
              }
          }
          if (mm == 2) {
              var lyear = false;
              if ((!(yy % 4) && yy % 100) || !(yy % 400)) {
                  lyear = true;
              }
              if ((lyear == false) && (dd >= 29)) {
                  return false;
              }
              if ((lyear == true) && (dd > 29)) {
                  return false;
              }
              return true;
          }

          return true;

      }
      else {
          return false;
      }
  }

  export function isDateTime(inputText: string) {

      if (inputText == null || typeof inputText != 'string') return false;

      // var dateformat = /^(0?[1-9]|[12][0-9]|3[01])[\/\-](0?[1-9]|1[012])[\/\-]\d{4}$/;
      var dateformat = /^\d{4}[\-](0[1-9]|1[012])[\-](0[1-9]|[12][0-9]|3[01]) ([01][0-9]|2[0123]):([0-5][0-9]):([0-5][0-9])$/;
      // Match the date format through regular expression
      if (inputText.match(dateformat)) {
          var splitStr = inputText.split(' ');
          var dateStr = splitStr[0];
          //var timeStr = splitStr[1];

          if (dateStr.length != 10) return false;
          var dd = parseInt(dateStr.substring(8,10));
          var mm = parseInt(dateStr.substring(5, 7));
          var yy = parseInt(dateStr.substring(0, 4));
          // Create list of days of a month [assume there is no leap year by default]
          var ListofDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
          if (mm == 1 || mm > 2) {
              if (dd > ListofDays[mm - 1]) {
                  return false;
              }
          }
          if (mm == 2) {
              var lyear = false;
              if ((!(yy % 4) && yy % 100) || !(yy % 400)) {
                  lyear = true;
              }
              if ((lyear == false) && (dd >= 29)) {
                  return false;
              }
              if ((lyear == true) && (dd > 29)) {
                  return false;
              }
              return true;
          }

          return true;

      }
      else {
          return false;
      }
  }
  export function isTime(inputText: string) {

      if (inputText == null || typeof inputText != 'string') return false;

      var timeformat = /^([01][0-9]|2[0123]):([0-5][0-9]):([0-5][0-9])$/;
      // Match the date format through regular expression
      return inputText.match(timeformat) != null;
  }

/**
 * Accepts YYYY-MM-DD, YYYY/MM/DD and the German notation DD.MM.YYYY.
 * @returns YYYY-MM-DD or null if text is not a valid date
 */
export function parseDate(text: string): string | null {
    let year: string, month: string, day: string;

    let match = text.match(/^(\d{4})([-\/])(\d{1,2})\2(\d{1,2})$/);
    if (match) {
        [, year, , month, day] = match;
    } else {
        match = text.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/);
        if (!match) return null;
        [, day, month, year] = match;
    }

    let y = Number(year), m = Number(month), d = Number(day);
    if (m < 1 || m > 12) return null;

    let isLeapYear = (y % 4 == 0 && y % 100 != 0) || y % 400 == 0;
    let daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    if (d < 1 || d > daysInMonth) return null;

    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/**
 * Accepts h:mm and h:mm:ss
 * @returns hh:mm:ss or null if text is not a valid time
 */
export function parseTime(text: string): string | null {
    let match = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!match) return null;
    if (Number(match[1]) > 23 || Number(match[2]) > 59 || Number(match[3] ?? 0) > 59) return null;
    return `${match[1].padStart(2, "0")}:${match[2]}:${match[3] ?? "00"}`;
}

/**
 * Accepts date and time in the notations of parseDate and parseTime, separated by spaces or T. The time may be omitted.
 * @returns yyyy-mm-dd hh:mm:ss or null if text is not a valid timestamp
 */
export function parseDateTime(text: string): string | null {
    let match = text.trim().match(/^([^\sT]+)(?:(?:\s+|T)(\S+))?$/);
    if (!match) return null;
    let date = parseDate(match[1]);
    let time = parseTime(match[2] ?? "00:00:00");
    return date && time ? date + " " + time : null;
}
