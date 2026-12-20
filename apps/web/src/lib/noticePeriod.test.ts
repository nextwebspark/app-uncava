import { describe, expect, it } from "vitest";
import { showTranslations } from "./language/languageStore";
import { ENGLISH, PSEUDO } from "./language/languages";
import {
  noticePairLabel,
  noticePeriodOfPair,
  noticePeriodText,
  noticeSummaryOf,
  NOTICE_PERIOD_VALUES,
  NOTICE_PERIODS,
  pairOfNoticePeriod,
} from "./noticePeriod";

describe("noticePeriod", () => {
  it("reads a stored pair as the option it names, in whatever unit it was stated", () => {
    expect(noticePeriodOfPair(3, "MONTHS")).toBe("3 months");
    expect(noticePeriodOfPair(90, "DAYS")).toBe("3 months");
    expect(noticePeriodOfPair(26, "WEEKS")).toBe("6 months");
    expect(noticePeriodOfPair(0, "MONTHS")).toBe("None");
  });

  it("reads a pair nobody offers as nothing, so the picker keeps it as recorded", () => {
    expect(noticePeriodOfPair(6, "WEEKS")).toBeNull();
    expect(noticePeriodOfPair(45, "DAYS")).toBeNull();
    expect(noticePeriodOfPair(null, null)).toBeNull();
    expect(noticePeriodOfPair(3, null)).toBeNull();
    expect(noticePairLabel(6, "WEEKS")).toBe("6 weeks");
  });

  it("writes every offered period back as a pair the brief can store", () => {
    for (const period of NOTICE_PERIODS) {
      const pair = pairOfNoticePeriod(period.value);
      expect(pair).toEqual({ noticeValue: period.months, noticeUnit: "MONTHS" });
      expect(noticePeriodOfPair(pair!.noticeValue, pair!.noticeUnit)).toBe(period.value);
    }
    expect(pairOfNoticePeriod("6 weeks")).toBeNull();
  });

  it("summarises None as a sentence rather than 'None notice'", () => {
    expect(noticeSummaryOf("None")).toBe("No notice period");
    expect(noticeSummaryOf("3 months")).toBe("3 months notice");
    expect(noticeSummaryOf(null)).toBeNull();
  });

  it("keeps every stored value English while the reader's language draws it", () => {
    showTranslations(PSEUDO, {});
    try {
      expect(NOTICE_PERIOD_VALUES).toEqual(["None", "1 month", "2 months", "3 months", "6 months"]);
      expect(noticePeriodText("3 months")).not.toBe("3 months");
      expect(noticePeriodText("10 weeks")).toBe("10 weeks");
      expect(pairOfNoticePeriod("3 months")).toEqual({ noticeValue: 3, noticeUnit: "MONTHS" });
    } finally {
      showTranslations(ENGLISH, {});
    }
  });
});
