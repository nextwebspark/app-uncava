import { sharedWording } from "./shared/wording";

/**
 * The seniority ladder, shared by brief and candidate so the two never drift. Both tokens live here: the candidate
 * contract sends the English token ("N-1"), the position contract the tier name; the server stores the name.
 */

export type SeniorityTier = "BOARD" | "C_SUITE" | "N_MINUS_1" | "N_MINUS_2" | "N_MINUS_3";

/** @untranslated The candidate contract's token for each tier, ordered from the board down, as every picker offers. */
const TOKENS = {
  BOARD: "Board",
  C_SUITE: "C-Suite",
  N_MINUS_1: "N-1",
  N_MINUS_2: "N-2",
  N_MINUS_3: "N-3",
} as const satisfies Record<SeniorityTier, string>;

export const SENIORITY_TIERS = Object.keys(TOKENS) as SeniorityTier[];

export type SeniorityToken = (typeof TOKENS)[SeniorityTier];

export const SENIORITY_TOKENS = Object.values(TOKENS) as SeniorityToken[];

/** Each tier as a reader reads it; "N-1" reads the same in every language. */
export const SENIORITY_LABELS: Record<SeniorityTier, string> = {
  get BOARD() {
    return sharedWording.text("seniority.board");
  },
  get C_SUITE() {
    return sharedWording.text("seniority.cSuite");
  },
  N_MINUS_1: TOKENS.N_MINUS_1,
  N_MINUS_2: TOKENS.N_MINUS_2,
  N_MINUS_3: TOKENS.N_MINUS_3,
};

/** A candidate's stored token as a reader reads it; one no tier holds reads as it was stored. */
export function seniorityText(token: string): string {
  const tier = SENIORITY_TIERS.find((candidate) => TOKENS[candidate] === token);
  return tier ? SENIORITY_LABELS[tier] : token;
}
