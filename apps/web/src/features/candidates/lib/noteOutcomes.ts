import type { NoteOutcome, PersonNoteKind } from "../api/types";
import { candidatesWording } from "../wording";

/** Each outcome's words: a call's are the sequence call step's own four (`Outreach.dc.html`), a WhatsApp log's two. */
const OUTCOME_LABELS: Record<NoteOutcome, string> = {
  get connected() { return candidatesWording.text("noteOutcomes.connected"); },
  get voicemail() { return candidatesWording.text("noteOutcomes.leftVoicemail"); },
  get no_answer() { return candidatesWording.text("noteOutcomes.noAnswer"); },
  get wrong_number() { return candidatesWording.text("noteOutcomes.wrongNumber"); },
  get sent() { return candidatesWording.text("noteOutcomes.sentAMessage"); },
  get replied() { return candidatesWording.text("noteOutcomes.theyReplied"); },
};

const optionsOf = (outcomes: readonly NoteOutcome[]) =>
  outcomes.map((value) => ({ value, get label() { return OUTCOME_LABELS[value]; } }));

export const CALL_OUTCOMES = optionsOf(["connected", "voicemail", "no_answer", "wrong_number"]);
export const WHATSAPP_OUTCOMES = optionsOf(["sent", "replied"]);

/** The outcomes a kind of log may say, or null for one that says none. */
export function outcomesOf(kind: PersonNoteKind): readonly { value: NoteOutcome; label: string }[] | null {
  if (kind === "call") return CALL_OUTCOMES;
  if (kind === "whatsapp") return WHATSAPP_OUTCOMES;
  return null;
}

export function outcomeQuestionOf(kind: PersonNoteKind): string {
  return kind === "whatsapp" ? candidatesWording.text("noteOutcomes.whatHappened") : candidatesWording.text("noteOutcomes.howDidTheCallGo");
}

export function outcomeLabel(outcome: NoteOutcome): string {
  return OUTCOME_LABELS[outcome];
}

/** An outcome inside a sentence: "called (left voicemail)". */
const OUTCOME_PHRASES: Record<NoteOutcome, string> = {
  get connected() { return candidatesWording.text("noteOutcomes.connectedPhrase"); },
  get voicemail() { return candidatesWording.text("noteOutcomes.leftVoicemailPhrase"); },
  get no_answer() { return candidatesWording.text("noteOutcomes.noAnswerPhrase"); },
  get wrong_number() { return candidatesWording.text("noteOutcomes.wrongNumberPhrase"); },
  get sent() { return candidatesWording.text("noteOutcomes.sentAMessagePhrase"); },
  get replied() { return candidatesWording.text("noteOutcomes.theyRepliedPhrase"); },
};

export function outcomePhrase(outcome: NoteOutcome): string {
  return OUTCOME_PHRASES[outcome];
}

/** The toast once a log that says how it went is saved, from the composer or the log-it tray. */
export function loggedToastOf(kind: PersonNoteKind): string {
  return kind === "whatsapp"
    ? candidatesWording.text("noteOutcomes.whatsappLoggedToast")
    : candidatesWording.text("noteOutcomes.callLoggedToast");
}

/** An outcome as a note carries it (`no_answer`) or as a timeline line does (`NO_ANSWER`); null for none or unknown. */
export function noteOutcomeOf(value: string | null | undefined): NoteOutcome | null {
  const outcome = (value ?? "").toLowerCase();
  return outcome in OUTCOME_LABELS ? (outcome as NoteOutcome) : null;
}
