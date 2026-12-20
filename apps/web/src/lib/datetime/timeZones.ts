import { offsetOf } from "./zone";
import { sharedWording } from "../shared/wording";

/**
 * The fixed list of time zones a workspace or a person chooses from — the API's `data/time-zones.json`, which
 * refuses anything else (`timeZones.test.ts` holds the two equal).
 */
export interface OfferedTimeZone {
  zone: string;
  label: string;
}

export const OFFERED_TIME_ZONES: readonly OfferedTimeZone[] = [
  { zone: "UTC", get label() { return sharedWording.text("timeZones.coordinatedUniversalTime"); } },
  { zone: "Asia/Dubai", get label() { return sharedWording.text("timeZones.dubaiAbuDhabi"); } },
  { zone: "Asia/Muscat", get label() { return sharedWording.text("timeZones.muscat"); } },
  { zone: "Asia/Riyadh", get label() { return sharedWording.text("timeZones.riyadhJeddah"); } },
  { zone: "Asia/Qatar", get label() { return sharedWording.text("timeZones.doha"); } },
  { zone: "Asia/Kuwait", get label() { return sharedWording.text("timeZones.kuwaitCity"); } },
  { zone: "Asia/Bahrain", get label() { return sharedWording.text("timeZones.manama"); } },
  { zone: "Africa/Cairo", get label() { return sharedWording.text("timeZones.cairo"); } },
  { zone: "Asia/Amman", get label() { return sharedWording.text("timeZones.amman"); } },
  { zone: "Asia/Beirut", get label() { return sharedWording.text("timeZones.beirut"); } },
  { zone: "Asia/Baghdad", get label() { return sharedWording.text("timeZones.baghdad"); } },
  { zone: "Asia/Tehran", get label() { return sharedWording.text("timeZones.tehran"); } },
  { zone: "Europe/Istanbul", get label() { return sharedWording.text("timeZones.istanbul"); } },
  { zone: "Africa/Casablanca", get label() { return sharedWording.text("timeZones.casablanca"); } },
  { zone: "Africa/Lagos", get label() { return sharedWording.text("timeZones.lagos"); } },
  { zone: "Africa/Nairobi", get label() { return sharedWording.text("timeZones.nairobi"); } },
  { zone: "Africa/Johannesburg", get label() { return sharedWording.text("timeZones.johannesburg"); } },
  { zone: "Europe/London", get label() { return sharedWording.text("timeZones.london"); } },
  { zone: "Europe/Paris", get label() { return sharedWording.text("timeZones.paris"); } },
  { zone: "Europe/Berlin", get label() { return sharedWording.text("timeZones.berlin"); } },
  { zone: "Europe/Athens", get label() { return sharedWording.text("timeZones.athens"); } },
  { zone: "Europe/Moscow", get label() { return sharedWording.text("timeZones.moscow"); } },
  { zone: "Asia/Karachi", get label() { return sharedWording.text("timeZones.karachi"); } },
  { zone: "Asia/Kolkata", get label() { return sharedWording.text("timeZones.mumbaiNewDelhi"); } },
  { zone: "Asia/Dhaka", get label() { return sharedWording.text("timeZones.dhaka"); } },
  { zone: "Asia/Bangkok", get label() { return sharedWording.text("timeZones.bangkok"); } },
  { zone: "Asia/Singapore", get label() { return sharedWording.text("timeZones.singapore"); } },
  { zone: "Asia/Hong_Kong", get label() { return sharedWording.text("timeZones.hongKong"); } },
  { zone: "Asia/Shanghai", get label() { return sharedWording.text("timeZones.beijingShanghai"); } },
  { zone: "Asia/Tokyo", get label() { return sharedWording.text("timeZones.tokyo"); } },
  { zone: "Asia/Seoul", get label() { return sharedWording.text("timeZones.seoul"); } },
  { zone: "Australia/Perth", get label() { return sharedWording.text("timeZones.perth"); } },
  { zone: "Australia/Sydney", get label() { return sharedWording.text("timeZones.sydney"); } },
  { zone: "Pacific/Auckland", get label() { return sharedWording.text("timeZones.auckland"); } },
  { zone: "Pacific/Honolulu", get label() { return sharedWording.text("timeZones.honolulu"); } },
  { zone: "America/Anchorage", get label() { return sharedWording.text("timeZones.anchorage"); } },
  { zone: "America/Los_Angeles", get label() { return sharedWording.text("timeZones.pacificTimeLosAngeles"); } },
  { zone: "America/Denver", get label() { return sharedWording.text("timeZones.mountainTimeDenver"); } },
  { zone: "America/Chicago", get label() { return sharedWording.text("timeZones.centralTimeChicago"); } },
  { zone: "America/New_York", get label() { return sharedWording.text("timeZones.easternTimeNewYork"); } },
  { zone: "America/Mexico_City", get label() { return sharedWording.text("timeZones.mexicoCity"); } },
  { zone: "America/Sao_Paulo", get label() { return sharedWording.text("timeZones.saoPaulo"); } },
];

/** "(GMT+04:00) Dubai, Abu Dhabi" — the offset as it stands at `now`, so daylight saving reads right. */
export function timeZoneOptionLabel(offered: OfferedTimeZone, now: Date = new Date()): string {
  return `(${paddedOffsetOf(now, offered.zone)}) ${offered.label}`;
}

/** The list as a picker draws it: west to east by today's offset, ties in the list's own order. */
export function timeZonesByOffset(now: Date = new Date()): readonly OfferedTimeZone[] {
  return [...OFFERED_TIME_ZONES].sort((left, right) => offsetOf(now, left.zone) - offsetOf(now, right.zone));
}

/** A zone the list does not offer, as a picker still shows the one someone saved before it: "Tashkent". */
export function zoneCityLabel(zone: string): string {
  return OFFERED_TIME_ZONES.find((offered) => offered.zone === zone)?.label
    ?? (zone.split("/").pop() ?? zone).replace(/_/g, " ");
}

/** "Dubai" — the zone's own city, how a sentence names its clock ("Your computer is on Dubai time"). */
export function zoneCityOf(zone: string): string {
  return (zone.split("/").pop() ?? zone).replace(/_/g, " ");
}

function paddedOffsetOf(now: Date, zone: string): string {
  const minutes = Math.round(offsetOf(now, zone) / 60_000);
  const sign = minutes < 0 ? "-" : "+";
  const hours = String(Math.floor(Math.abs(minutes) / 60)).padStart(2, "0");
  const rest = String(Math.abs(minutes) % 60).padStart(2, "0");
  return `GMT${sign}${hours}:${rest}`;
}

export function isOfferedTimeZone(zone: string | null | undefined): boolean {
  return !!zone && OFFERED_TIME_ZONES.some((offered) => offered.zone === zone);
}
