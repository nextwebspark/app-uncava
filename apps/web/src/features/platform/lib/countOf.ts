import { formatNumber } from "../../../lib/format";

/** "1 case", "3 cases": the platform console's own English plural; tenant screens use a plural inside their text. */
export function countOf(count: number, noun: string): string {
  return `${formatNumber(count)} ${noun}${count === 1 ? "" : "s"}`;
}
