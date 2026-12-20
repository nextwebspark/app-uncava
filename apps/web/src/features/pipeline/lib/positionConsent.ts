import { formatInstantDate, formatMonthYear } from "../../../lib/datetime";
import type { ConsentChannel, PositionConsentRow } from "../../candidates/api/types";
import { CONSENT_LABELS, markKindOf, type ConsentMarkKind } from "../../candidates/lib/consentChoice";
import { pipelineWording } from "../wording";

const HOW: Record<ConsentChannel, string> = {
  get phone() { return pipelineWording.text("positionConsent.onACall"); },
  get meeting() { return pipelineWording.text("positionConsent.inAMeeting"); },
  get email() { return pipelineWording.text("positionConsent.byEmail"); },
  get message() { return pipelineWording.text("positionConsent.inAMessage"); },
  get in_writing() { return pipelineWording.text("positionConsent.inANote"); },
  get privacy_page() { return pipelineWording.text("positionConsent.onTheConsentPage"); },
};

/** A card's consent mark and the lines its tooltip draws (`PositionPipeline.dc.html`). */
export interface CardConsentLines {
  kind: ConsentMarkKind;
  label: string;
  how: string;
  when: string;
  cta: string;
  aria: string;
}

function day(instant: string | null | undefined): string {
  return formatInstantDate(instant) ?? "";
}

/** `start` when the terms open their line; mid-line after the answer's date otherwise. */
function termsOf(row: PositionConsentRow | undefined, kind: ConsentMarkKind, positionTitle: string, start: boolean): string {
  const at = start ? "yes" : "no";
  switch (kind) {
    case "all":
      return row?.endsAt ? pipelineWording.text("positionConsent.ends", { start: at, month: formatMonthYear(row.endsAt) ?? "" }) : "";
    case "role":
      return pipelineWording.text("positionConsent.whileThePositionTitleSearchIs", { start: at, positionTitle });
    case "declined":
      return pipelineWording.text("positionConsent.neverEndsHiddenFromEvery", { start: at });
    case "none":
      return row?.standing === "asked" && row.endsAt ? pipelineWording.text("positionConsent.lapses", { start: at, date: day(row.endsAt) }) : "";
  }
}

export function cardConsentLinesOf(row: PositionConsentRow | undefined, positionTitle: string): CardConsentLines {
  const kind = markKindOf(row?.standing);
  const label = CONSENT_LABELS[kind];
  const terms = termsOf(row, kind, positionTitle, true);
  const asked = row?.standing === "asked";
  const how =
    kind === "none"
      ? asked
        ? pipelineWording.text("positionConsent.askedByEmail")
        : pipelineWording.text("positionConsent.notAskedYet")
      : row?.channel
        ? HOW[row.channel]
        : pipelineWording.text("positionConsent.recorded");
  const midLine = termsOf(row, kind, positionTitle, false);
  const when =
    kind === "none" ? (asked ? terms : "") : [day(row?.answeredAt), midLine].filter(Boolean).join(" · ");
  const cta = kind === "none" ? pipelineWording.text("positionConsent.clickToRecordTheirAnswer") : pipelineWording.text("positionConsent.clickToChangeOrSee");
  return { kind, label, how, when, cta, aria: pipelineWording.text("positionConsent.aria", { label, cta }) };
}

/** Why a Declined keeps them from every client, on the locked switch. */
export function declinedHiddenTitleOf(row: PositionConsentRow | undefined): string {
  const at = day(row?.answeredAt);
  return pipelineWording.text("positionConsent.theyDeclinedValueDeclinedHides", { dated: at ? "yes" : "no", date: at });
}
