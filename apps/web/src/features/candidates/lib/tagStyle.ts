import type { CandidateTagColour } from "../api/types";
import { candidatesWording } from "../wording";

/** A tag's swatch as the pill draws it — the palette roles the Candidates mockup gives each colour. */
export const TAG_COLOURS: { value: CandidateTagColour; label: string; className: string; swatch: string }[] = [
  {
    value: "green",
    get label() { return candidatesWording.text("tagStyle.green"); },
    className: "text-u-direct bg-u-direct-tint",
    swatch: "bg-u-direct",
  },
  {
    value: "accent",
    get label() { return candidatesWording.text("tagStyle.accent"); },
    className: "text-u-accent bg-u-accent-tint",
    swatch: "bg-u-accent",
  },
  {
    value: "neutral",
    get label() { return candidatesWording.text("tagStyle.neutral"); },
    className: "text-u-text2 bg-u-raised",
    swatch: "bg-u-text3",
  },
  {
    value: "violet",
    get label() { return candidatesWording.text("tagStyle.violet"); },
    className: "text-u-chart-5 bg-u-chart-5/15",
    swatch: "bg-u-chart-5",
  },
  {
    value: "adjacent",
    get label() { return candidatesWording.text("tagStyle.blue"); },
    className: "text-u-adjacent bg-u-adjacent-tint",
    swatch: "bg-u-adjacent",
  },
  {
    value: "inferred",
    get label() { return candidatesWording.text("tagStyle.purple"); },
    className: "text-u-inferred bg-u-inferred-tint",
    swatch: "bg-u-inferred",
  },
];

const BY_VALUE = new Map(TAG_COLOURS.map((colour) => [colour.value, colour]));

/** Neutral for a colour this build has not heard of, so a tag the server stores always draws. */
export function tagClassName(colour: CandidateTagColour): string {
  return (BY_VALUE.get(colour) ?? TAG_COLOURS[2]).className;
}
