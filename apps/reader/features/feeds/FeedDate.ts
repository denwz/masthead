/** "Sun, 13 Dec 2026 07:00:00 +0100", in all the shortened ways feeds write it. */
const mailDate =
  /^(?:[a-z]+,?\s+)?(\d{1,2})[\s-]+([a-z]{3})[a-z]*[\s-]+(\d{4}|\d{2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([ap])m\b)?\s*(?:([+-])(\d{2}):?(\d{2})|([a-z]*))/i;
const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** Hours behind or ahead of UTC of the names that the RSS standard allows. */
const zones: Partial<Record<string, number>> = {
  EST: -5,
  EDT: -4,
  CST: -6,
  CDT: -5,
  MST: -7,
  MDT: -6,
  PST: -8,
  PDT: -7,
};
/** "2026-12-13 07:00", with a space where the standard has a T. */
const spacedDate = /^(\d{4}-\d{2}-\d{2})\s+(?=\d{2}:)/;
/** "07:00:00 +0100", where the standard has "07:00:00+01:00". */
const spacedZone = /(:\d{2}(?:\.\d+)?)\s*([+-]\d{2}):?(\d{2})$/;
/** No date is longer; what claims to be one isn't read. */
const longestDate = 100;

/**
 * The moment a feed's date names; null when it names none. Read here and not by the phone, which knows fewer of the
 * ways to write a date than feeds use.
 */
export function feedDate(text: string): number | null {
  const date = text.trim();
  if (date.length > longestDate) {
    return null;
  }
  const mail = mailDate.exec(date);
  if (mail === null) {
    const time = Date.parse(date.replace(spacedDate, "$1T").replace(spacedZone, "$1$2:$3"));
    return Number.isNaN(time) ? null : time;
  }
  const [
    ,
    day,
    monthName = "",
    year = "",
    hours,
    minutes,
    seconds = "0",
    half,
    sign,
    zoneHours,
    zoneMinutes,
    zone = "",
  ] = mail;
  const month = months.indexOf(monthName.toLowerCase());
  if (month === -1) {
    return null;
  }
  // Twelve is the first hour of its half of the day.
  const hour = half === undefined ? Number(hours) : (Number(hours) % 12) + (half.toLowerCase() === "p" ? 12 : 0);
  const fullYear = year.length === 2 ? 2000 + Number(year) : Number(year);
  const local = Date.UTC(fullYear, month, Number(day), hour, Number(minutes), Number(seconds));
  const ahead =
    sign === undefined
      ? (zones[zone.toUpperCase()] ?? 0) * 60
      : (sign === "-" ? -1 : 1) * (Number(zoneHours) * 60 + Number(zoneMinutes));
  return local - ahead * 60_000;
}
