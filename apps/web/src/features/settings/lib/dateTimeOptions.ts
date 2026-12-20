import {
  DATE_FORMATS,
  formatDate,
  formatFull,
  formatClock,
  isOfferedTimeZone,
  offsetLabelOf,
  TIME_FORMATS,
  timeZoneOptionLabel,
  timeZonesByOffset,
  zoneCityLabel,
  type DateFormatStyle,
  type DateTimePreferences,
  type TimeFormatStyle,
} from "../../../lib/datetime";
import type { ListboxOption } from "../../../components/ui/ListboxSelect";
import { settingsWording } from "../wording";

/** What the Date & time pickers offer — the same fixed sets on Settings → General and Settings → Profile. */

/** @untranslated A pattern spelled in its own letters, as every language's date-format picker shows it. */
export const DATE_FORMAT_PATTERNS: Record<DateFormatStyle, string> = {
  DD_MMM_YYYY: "DD MMM YYYY",
  MMM_D_YYYY: "MMM D, YYYY",
  DD_MM_YYYY: "DD/MM/YYYY",
  DD_MM_YYYY_DOT: "DD.MM.YYYY",
  MM_DD_YYYY: "MM/DD/YYYY",
  YYYY_MM_DD: "YYYY-MM-DD",
};

export const TIME_FORMAT_NAMES: Record<TimeFormatStyle, string> = {
  get H24() { return settingsWording.text("dateTimeOptions.hour24"); },
  get H12() { return settingsWording.text("dateTimeOptions.hour12"); },
};

/** The countries each zone is the clock of, so a search for "UAE" or "Saudi" finds it. */
const ZONE_COUNTRIES: Record<string, string> = {
  get UTC() { return settingsWording.text("dateTimeOptions.gmtGreenwich"); },
  get "Asia/Dubai"() { return settingsWording.text("dateTimeOptions.unitedArabEmiratesUaeSharjah"); },
  get "Asia/Muscat"() { return settingsWording.text("dateTimeOptions.oman"); },
  get "Asia/Riyadh"() { return settingsWording.text("dateTimeOptions.saudiArabiaKsaDammam"); },
  get "Asia/Qatar"() { return settingsWording.text("dateTimeOptions.qatar"); },
  get "Asia/Kuwait"() { return settingsWording.text("dateTimeOptions.kuwait"); },
  get "Asia/Bahrain"() { return settingsWording.text("dateTimeOptions.bahrain"); },
  get "Africa/Cairo"() { return settingsWording.text("dateTimeOptions.egypt"); },
  get "Asia/Amman"() { return settingsWording.text("dateTimeOptions.jordan"); },
  get "Asia/Beirut"() { return settingsWording.text("dateTimeOptions.lebanon"); },
  get "Asia/Baghdad"() { return settingsWording.text("dateTimeOptions.iraq"); },
  get "Asia/Tehran"() { return settingsWording.text("dateTimeOptions.iran"); },
  get "Europe/Istanbul"() { return settingsWording.text("dateTimeOptions.turkeyTurkiye"); },
  get "Africa/Casablanca"() { return settingsWording.text("dateTimeOptions.morocco"); },
  get "Africa/Lagos"() { return settingsWording.text("dateTimeOptions.nigeria"); },
  get "Africa/Nairobi"() { return settingsWording.text("dateTimeOptions.kenya"); },
  get "Africa/Johannesburg"() { return settingsWording.text("dateTimeOptions.southAfrica"); },
  get "Europe/London"() { return settingsWording.text("dateTimeOptions.unitedKingdomUkBritainEngland"); },
  get "Europe/Paris"() { return settingsWording.text("dateTimeOptions.france"); },
  get "Europe/Berlin"() { return settingsWording.text("dateTimeOptions.germany"); },
  get "Europe/Athens"() { return settingsWording.text("dateTimeOptions.greece"); },
  get "Europe/Moscow"() { return settingsWording.text("dateTimeOptions.russia"); },
  get "Asia/Karachi"() { return settingsWording.text("dateTimeOptions.pakistan"); },
  get "Asia/Kolkata"() { return settingsWording.text("dateTimeOptions.india"); },
  get "Asia/Dhaka"() { return settingsWording.text("dateTimeOptions.bangladesh"); },
  get "Asia/Bangkok"() { return settingsWording.text("dateTimeOptions.thailand"); },
  get "Asia/Singapore"() { return settingsWording.text("dateTimeOptions.singapore"); },
  get "Asia/Hong_Kong"() { return settingsWording.text("dateTimeOptions.hongKong"); },
  get "Asia/Shanghai"() { return settingsWording.text("dateTimeOptions.china"); },
  get "Asia/Tokyo"() { return settingsWording.text("dateTimeOptions.japan"); },
  get "Asia/Seoul"() { return settingsWording.text("dateTimeOptions.southKorea"); },
  get "Australia/Perth"() { return settingsWording.text("dateTimeOptions.australia"); },
  get "Australia/Sydney"() { return settingsWording.text("dateTimeOptions.australia"); },
  get "Pacific/Auckland"() { return settingsWording.text("dateTimeOptions.newZealand"); },
  get "Pacific/Honolulu"() { return settingsWording.text("dateTimeOptions.hawaiiUnitedStatesUsa"); },
  get "America/Anchorage"() { return settingsWording.text("dateTimeOptions.alaskaUnitedStatesUsa"); },
  get "America/Los_Angeles"() { return settingsWording.text("dateTimeOptions.unitedStatesUsa"); },
  get "America/Denver"() { return settingsWording.text("dateTimeOptions.unitedStatesUsa"); },
  get "America/Chicago"() { return settingsWording.text("dateTimeOptions.unitedStatesUsa"); },
  get "America/New_York"() { return settingsWording.text("dateTimeOptions.unitedStatesUsa"); },
  get "America/Mexico_City"() { return settingsWording.text("dateTimeOptions.mexico"); },
  get "America/Sao_Paulo"() { return settingsWording.text("dateTimeOptions.brazil"); },
};

/** The time zone list, west to east; a zone saved before the list stays offered, marked, so the picker is never blank. */
export function timeZoneSelectOptions(saved: string | null, now: Date = new Date()): ListboxOption<string>[] {
  const options: ListboxOption<string>[] = timeZonesByOffset(now).map((offered) => ({
    value: offered.zone,
    label: timeZoneOptionLabel(offered, now),
    keywords: keywordsOf(offered.zone, now),
  }));
  if (saved && !isOfferedTimeZone(saved)) {
    options.push({ value: saved, label: timeZoneLabelOf(saved, now), detail: settingsWording.text("dateTimeOptions.noLongerOffered"), keywords: keywordsOf(saved, now) });
  }
  return options;
}

/** The zone's id, its countries and its short offset ("GMT+4"), so "+4" finds Dubai as "(GMT+04:00)" alone would not. */
function keywordsOf(zone: string, now: Date): string {
  return `${zone.replace(/[/_]/g, " ")} ${ZONE_COUNTRIES[zone] ?? ""} ${offsetLabelOf(now, zone)}`;
}

/** "(GMT+04:00) Dubai, Abu Dhabi" for a listed zone, or the city and offset of one saved before the list. */
export function timeZoneLabelOf(zone: string, now: Date = new Date()): string {
  return timeZoneOptionLabel({ zone, label: zoneCityLabel(zone) }, now);
}

/** Each format as today's date reads in it, the pattern beside it: "04 Dec 2026" · "DD MMM YYYY". */
export function dateFormatSelectOptions(now: Date = new Date()): ListboxOption<DateFormatStyle>[] {
  return DATE_FORMATS.map((format) => ({
    value: format,
    label: formatDate(now, { dateFormat: format }),
    detail: DATE_FORMAT_PATTERNS[format],
  }));
}

/** "14:30 · 24-hour", "2:30 PM · 12-hour". */
export function timeFormatSelectOptions(): { value: TimeFormatStyle; label: string }[] {
  return TIME_FORMATS.map((format) => ({ value: format, label: timeFormatLabelOf(format) }));
}

export function timeFormatLabelOf(format: TimeFormatStyle): string {
  return `${formatClock("14:30", { timeFormat: format })} · ${TIME_FORMAT_NAMES[format]}`;
}

/** "Tue, 04 Dec 2026, 14:30 GMT+4 · Dubai, Abu Dhabi" — this moment as the choice being made would show it. */
export function previewOf(preferences: DateTimePreferences, now: Date = new Date()): string {
  return `${formatFull(now, preferences)} · ${zoneCityLabel(preferences.timeZone)}`;
}
