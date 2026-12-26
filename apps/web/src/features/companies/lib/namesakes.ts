import { ApiRequestError } from "../../../lib/apiClient";
import { codeOf } from "../../../lib/errorCodes";

/** The people of that name already known there, when that is why someone typed in was refused; empty otherwise. */
export function namesakesIn(error: unknown): string[] {
  return codeOf(error) === "CANDIDATE_POSSIBLE_DUPLICATE" && error instanceof ApiRequestError
    ? (error.problem.personIds ?? [])
    : [];
}
