import { unitsWording } from "../wording";
export function openPositionsLabel(count: number): string {
  return unitsWording.text("openPositions.openPositionsCount", { count });
}
