import type { RecipientTokens } from "../api/sequenceApi";
import { bookingLinkPlaceholder, TOKEN_PATTERN, tokenValueOf } from "./sequenceTokens";
import { outreachWording } from "../wording";

/** What a consultant reads for each variable the composer fills, in the glossary's words. */
export const VARIABLE_LABELS: Record<string, string> = {
  get firstName() { return outreachWording.text("variableChips.firstName"); },
  get currentTitle() { return outreachWording.text("variableChips.currentTitle"); },
  get currentCompany() { return outreachWording.text("variableChips.currentCompany"); },
  get positionTitle() { return outreachWording.text("variableChips.positionTitle"); },
  get location() { return outreachWording.text("candidateDetailsPane.location"); },
  get senderFirstName() { return outreachWording.text("variableChips.yourFirstName"); },
  get bookingLink() { return outreachWording.text("variableChips.yourBookingLink"); },
};

/** A variable's name inside a sentence. */
const VARIABLE_NOUNS: Record<string, string> = {
  get firstName() { return outreachWording.text("variableChips.nounFirstName"); },
  get currentTitle() { return outreachWording.text("variableChips.nounCurrentTitle"); },
  get currentCompany() { return outreachWording.text("variableChips.nounCurrentCompany"); },
  get positionTitle() { return outreachWording.text("variableChips.nounPositionTitle"); },
  get location() { return outreachWording.text("variableChips.nounLocation"); },
  get senderFirstName() { return outreachWording.text("variableChips.nounSenderFirstName"); },
  get bookingLink() { return outreachWording.text("variableChips.nounBookingLink"); },
};

export type VariableChipKind = "value" | "fallback" | "blank";

/** One variable as an email to one person shows it: their value where it falls, never `{{name}}`. */
export interface VariableChip {
  kind: VariableChipKind;
  /** The value, or the fallback standing in, or the variable's label where nothing is on file and nothing stands in. */
  text: string;
  label: string;
  title: string;
}

/** Null for a name no email fills: it stays as typed, so a misspelling shows. */
export function chipOf(
  name: string,
  fallback: string | null,
  tokens: RecipientTokens,
  forWhom: string,
): VariableChip | null {
  const label = VARIABLE_LABELS[name];
  if (!label) return null;
  if (name === "bookingLink") {
    const link = tokens.bookingLink?.trim() ?? "";
    return { kind: "value", text: link || bookingLinkPlaceholder(), label, title: outreachWording.text("variableChips.labelMadeForYouWhen", { label }) };
  }
  const value = tokenValueOf(tokens, name);
  if (value === null) return null;
  if (value) {
    return { kind: "value", text: value, label, title: name === "senderFirstName" ? label : outreachWording.text("variableChips.labelFromForWhomSProfile", { label, forWhom }) };
  }
  if (fallback) {
    return { kind: "fallback", text: fallback, label, title: outreachWording.text("variableChips.nothingOnFileForForWhom", { forWhom, label: VARIABLE_NOUNS[name] }) };
  }
  return { kind: "blank", text: label, label, title: outreachWording.text("variableChips.nothingOnFileForForWhomLabel", { forWhom, label: VARIABLE_NOUNS[name] }) };
}

export const CHIP_CLASS: Record<VariableChipKind, string> = {
  value: "cursor-pointer rounded-u-control bg-u-accent-tint px-1 text-u-text",
  fallback: "cursor-pointer rounded-u-control border border-dashed border-u-border-strong px-1 text-u-text2",
  blank: "cursor-pointer rounded-u-control bg-u-offlimits-tint px-1 font-medium text-u-offlimits ring-1 ring-u-offlimits",
};

/** `start` and `end` are where the piece's own words are in the line, as typed. */
export type TextPiece = ({ text: string } | { text: string; name: string; chip: VariableChip }) & { start: number; end: number };

/** A line of words cut into plain text and the chips its variables are, for a field that cannot draw them in place. */
export function piecesOf(
  text: string,
  tokens: RecipientTokens,
  forWhom: string,
  accepts: (name: string) => boolean,
): TextPiece[] {
  const pieces: TextPiece[] = [];
  let last = 0;
  for (const match of text.matchAll(new RegExp(TOKEN_PATTERN.source, "g"))) {
    const fallback = match[2]?.replace(/\s+/g, " ").trim() || null;
    const chip = accepts(match[1]) ? chipOf(match[1], fallback, tokens, forWhom) : null;
    if (!chip) continue;
    const at = match.index ?? 0;
    if (at > last) pieces.push({ text: text.slice(last, at), start: last, end: at });
    pieces.push({ text: chip.text, name: match[1], chip, start: at, end: at + match[0].length });
    last = at + match[0].length;
  }
  if (last < text.length) pieces.push({ text: text.slice(last), start: last, end: text.length });
  return pieces;
}
