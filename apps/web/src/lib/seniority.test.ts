import { afterEach, describe, expect, it } from "vitest";
import { showTranslations } from "./language/languageStore";
import { ENGLISH, PSEUDO } from "./language/languages";
import { SENIORITY_LABELS, SENIORITY_TOKENS, seniorityText } from "./seniority";

afterEach(() => showTranslations(ENGLISH, {}));

describe("seniority", () => {
  it("sends the same English token whatever the reader's language, and draws the tier in it", () => {
    showTranslations(PSEUDO, {});
    expect(SENIORITY_TOKENS).toEqual(["Board", "C-Suite", "N-1", "N-2", "N-3"]);
    expect(SENIORITY_LABELS.BOARD).not.toBe("Board");
    expect(seniorityText("C-Suite")).toBe(SENIORITY_LABELS.C_SUITE);
    expect(seniorityText("N-2")).toBe("N-2");
    expect(seniorityText("Founder")).toBe("Founder");
  });
});
