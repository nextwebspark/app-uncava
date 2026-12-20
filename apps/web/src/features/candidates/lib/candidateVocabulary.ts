import { SENIORITY_TOKENS } from "../../../lib/seniority";
import type {
  CandidateGender,
  CandidateMobility,
  CandidateSeniority,
  CandidateSource,
  LocalNational,
} from "../api/types";
import { candidatesWording } from "../wording";

/**
 * The wire tokens are what a consultant writes, so they are also the labels. The ladder itself is
 * shared with the position brief — see lib/seniority.ts.
 */
export const CANDIDATE_SENIORITIES: CandidateSeniority[] = SENIORITY_TOKENS;

/**
 * The five periods a mandate offers, shared with the brief's own — see lib/noticePeriod.ts. The
 * label is the stored value; a row may hold something else, which the drawer keeps offered as
 * recorded rather than clearing.
 */
export { NOTICE_PERIODS as CANDIDATE_NOTICE_PERIODS } from "../../../lib/noticePeriod";

/**
 * Local-national status as the Background section offers it (`Position.dc.html`'s LOCAL_NATIONAL). Its blank, Not
 * confirmed, is what no report counts; Not a local national is a status somebody confirmed.
 */
export const LOCAL_NATIONALS: { value: LocalNational; label: string }[] = [
  { value: "uae_national", get label() { return candidatesWording.text("candidateVocabulary.uaeNational"); } },
  { value: "ksa_national", get label() { return candidatesWording.text("candidateVocabulary.ksaNational"); } },
  {
    value: "other_gcc_national",
    get label() { return candidatesWording.text("candidateVocabulary.otherGccNational"); },
  },
  {
    value: "not_local_national",
    get label() { return candidatesWording.text("candidateVocabulary.notALocalNational"); },
  },
];

export const localNationalUnsetLabel = () => candidatesWording.text("candidateVocabulary.notConfirmed");

export function localNationalLabel(status: LocalNational | null): string | null {
  return LOCAL_NATIONALS.find((option) => option.value === status)?.label ?? null;
}

/**
 * Gender as it reads on screen. Absent is not a fourth value: a profile with nothing recorded shows
 * no gender at all rather than "Unknown", because the report counts those rows as unmeasured.
 */
export const CANDIDATE_GENDERS: { value: CandidateGender; label: string }[] = [
  { value: "female", get label() { return candidatesWording.text("candidateVocabulary.female"); } },
  { value: "male", get label() { return candidatesWording.text("candidateVocabulary.male"); } },
  { value: "other", get label() { return candidatesWording.text("candidateVocabulary.other"); } },
];

export function candidateGenderLabel(gender: CandidateGender | null): string | null {
  return CANDIDATE_GENDERS.find((option) => option.value === gender)?.label ?? null;
}

/**
 * How far an executive would move, as the Compensation editor offers it (`Position.dc.html`'s MOBILITY). Its blank,
 * Not established, is a different fact from `none`, which somebody asked and recorded.
 */
export const CANDIDATE_MOBILITIES: { value: CandidateMobility; label: string }[] = [
  { value: "none", get label() { return candidatesWording.text("candidateVocabulary.notOpenToRelocating"); } },
  { value: "country", get label() { return candidatesWording.text("candidateVocabulary.openWithinTheCountry"); } },
  { value: "region", get label() { return candidatesWording.text("candidateVocabulary.openWithinTheRegion"); } },
  { value: "international", get label() { return candidatesWording.text("candidateVocabulary.openInternationally"); } },
];

export function candidateMobilityLabel(mobility: CandidateMobility | null | undefined): string | null {
  return CANDIDATE_MOBILITIES.find((option) => option.value === mobility)?.label ?? null;
}

/** Which door a profile came through, in the colours the Companies grid gives the same three sources. */
export const CANDIDATE_SOURCE_STYLES: Record<CandidateSource, { label: string; className: string }> = {
  manual: {
    get label() { return candidatesWording.text("candidateVocabulary.manual"); },
    className: "text-u-accent bg-u-accent-tint",
  },
  csv: {
    get label() { return candidatesWording.text("candidateVocabulary.import"); },
    className: "text-u-text2 bg-u-border",
  },
  extension: {
    get label() { return candidatesWording.text("candidateVocabulary.plugin"); },
    className: "text-u-direct bg-u-direct-tint",
  },
  ai_sourced: {
    get label() { return candidatesWording.text("candidateVocabulary.sourced"); },
    className: "text-u-text2 bg-u-border",
  },
  people_search: {
    get label() { return candidatesWording.text("candidateVocabulary.peopleSearch"); },
    className: "text-u-text2 bg-u-border",
  },
};
