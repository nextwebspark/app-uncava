import { describe, expect, it } from "vitest";
import { offersLanguageChoice } from "./languageOptions";

describe("offersLanguageChoice", () => {
  it("offers a choice only once a language besides English is shown", () => {
    expect(offersLanguageChoice([])).toBe(false);
    expect(offersLanguageChoice([{ code: "en", name: "English", status: "OFFERED" }])).toBe(false);
    expect(
      offersLanguageChoice([
        { code: "en", name: "English", status: "OFFERED" },
        { code: "de", name: "Deutsch", status: "BETA" },
      ]),
    ).toBe(true);
  });
});
