import { afterEach, describe, expect, it } from "vitest";
import {
  compareCodes,
  compareWords,
  formatAgo,
  formatCompactNumber,
  formatDollars,
  formatJustNow,
  formatList,
  formatNumber,
  formatYesterday,
  monthName,
  namedDate,
  weekdayName,
} from "./format";
import { showTranslations } from "./languageStore";
import { ENGLISH, languageOf, PSEUDO } from "./languages";

const DAY = { year: 2026, month: 12, day: 4 };

function show(code: "de" | "fr"): void {
  showTranslations(languageOf(code)!, {});
}

/** CLDR spaces some figures with a narrow no-break space; the assertions read plain spaces. */
function plain(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

afterEach(() => {
  showTranslations(ENGLISH, {});
});

describe("English keeps its shapes", () => {
  it("formats numbers, compact figures and dollars", () => {
    expect(formatNumber(450000)).toBe("450,000");
    expect(formatNumber(1234.5678)).toBe("1,234.568");
    expect(formatNumber(12.5, { maximumFractionDigits: 0 })).toBe("13");
    expect([950, 12_345, 1_234_567, 1_200_000_000].map(formatCompactNumber)).toEqual(["950", "12.3K", "1.2M", "1.2B"]);
    expect([1_200_000_000, 45_000_000, 12_345].map(formatDollars)).toEqual(["$1.2B", "$45M", "$12,345"]);
  });

  it("joins lists and counts back in time", () => {
    expect(formatList([])).toBe("");
    expect(formatList(["Ana"])).toBe("Ana");
    expect(formatList(["Ana", "Ben"])).toBe("Ana and Ben");
    expect(formatList(["Ana", "Ben", "Chloé"])).toBe("Ana, Ben and Chloé");
    expect(formatAgo(1, "hour")).toBe("1 hour ago");
    expect(formatAgo(5, "minute")).toBe("5 minutes ago");
    expect(formatAgo(24, "minute", "narrow")).toBe("24m ago");
    expect(formatAgo(2, "day", "narrow")).toBe("2d ago");
    expect(formatYesterday()).toBe("yesterday");
    expect(formatJustNow("active now")).toBe("active now");
  });

  it("names months and weekdays as it always has", () => {
    expect(monthName(9)).toBe("Sep");
    expect(monthName(12, "long")).toBe("December");
    expect(weekdayName("TUESDAY")).toBe("Tue");
    expect(namedDate(DAY, "date", false)).toBe("04 Dec 2026");
    expect(namedDate(DAY, "date", true)).toBe("Dec 4, 2026");
    expect(namedDate(DAY, "dayMonth", false)).toBe("4 Dec");
    expect(namedDate(DAY, "weekdayDayMonth", false)).toBe("Fri 4 Dec");
    expect(namedDate(DAY, "weekdayDayMonth", true)).toBe("Fri, Dec 4");
    expect(namedDate(DAY, "monthYear", false)).toBe("Dec 2026");
    expect(namedDate(DAY, "longMonthYear", false)).toBe("December 2026");
  });

  it("formats the pseudo language as English", () => {
    showTranslations(PSEUDO, {});
    expect(formatNumber(1234.5)).toBe("1,234.5");
    expect(monthName(9)).toBe("Sep");
  });
});

describe("German", () => {
  it("formats numbers with its own marks", () => {
    show("de");
    expect(formatNumber(450000)).toBe("450.000");
    expect(formatNumber(7.5)).toBe("7,5");
    expect(plain(formatCompactNumber(1_234_567))).toBe("1,2 Mio.");
    expect(plain(formatDollars(1_200_000_000))).toBe("1,2 Mrd. $");
    expect(plain(formatDollars(45_000_000))).toBe("45 Mio. $");
    expect(plain(formatDollars(12_345))).toBe("12.345 $");
  });

  it("joins lists and counts back in time in German", () => {
    show("de");
    expect(formatList(["Ana", "Ben", "Chloé"])).toBe("Ana, Ben und Chloé");
    expect(formatAgo(5, "minute")).toBe("vor 5 Minuten");
    expect(formatAgo(1, "hour")).toBe("vor 1 Stunde");
    expect(formatYesterday()).toBe("gestern");
    expect(formatJustNow("active now")).toBe("jetzt");
  });

  it("names months and weekdays, and orders a date its own way", () => {
    show("de");
    expect(monthName(3)).toBe("Mär");
    expect(monthName(12, "long")).toBe("Dezember");
    expect(weekdayName("TUESDAY")).toBe("Di");
    expect(namedDate(DAY, "date", false)).toBe("04. Dez. 2026");
    expect(namedDate(DAY, "dayMonth", false)).toBe("4. Dez.");
    expect(namedDate(DAY, "weekdayDayMonth", true)).toBe("Fr., 4. Dez.");
    expect(namedDate(DAY, "longMonthYear", false)).toBe("Dezember 2026");
  });

  it("sorts names with their umlauts beside the plain letter", () => {
    show("de");
    expect(["Zimmer", "Özil", "Ober", "Müller", "Mueller"].sort((a, b) => compareWords(a, b))).toEqual([
      "Mueller",
      "Müller",
      "Ober",
      "Özil",
      "Zimmer",
    ]);
  });
});

describe("French", () => {
  it("formats numbers, lists and dates in French", () => {
    show("fr");
    expect(plain(formatNumber(450000))).toBe("450 000");
    expect(formatList(["Ana", "Ben", "Chloé"])).toBe("Ana, Ben et Chloé");
    expect(formatAgo(5, "minute")).toBe("il y a 5 minutes");
    expect(formatYesterday()).toBe("hier");
    expect(monthName(12)).toBe("déc.");
    expect(namedDate(DAY, "date", false)).toBe("04 déc. 2026");
    expect(namedDate(DAY, "weekdayDayMonth", false)).toBe("ven. 4 déc.");
  });

  it("sorts accented names beside the plain letter", () => {
    show("fr");
    expect(["Zoé", "Émile", "Eric", "Élodie"].sort((a, b) => compareWords(a, b))).toEqual([
      "Élodie",
      "Émile",
      "Eric",
      "Zoé",
    ]);
  });
});

describe("compareCodes", () => {
  it("orders keys and ISO dates the same in every language", () => {
    const keys = ["b.item", "a.Item", "a.item", "2026-12-04", "2026-01-31"];
    const english = [...keys].sort(compareCodes);
    show("de");
    expect([...keys].sort(compareCodes)).toEqual(english);
    expect(english.slice(0, 2)).toEqual(["2026-01-31", "2026-12-04"]);
  });

  it("orders numbered labels as numbers when asked", () => {
    expect(["Item 10", "Item 2"].sort((a, b) => compareWords(a, b, { numeric: true }))).toEqual(["Item 2", "Item 10"]);
  });
});
