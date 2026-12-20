import { describe, expect, it } from "vitest";

/**
 * A number, list or sort order follows the reader's language, which only `lib/language/format` knows. A locale named
 * elsewhere, or none at all (the computer's own), draws "1,234" for a German reader. The manifest names each
 * language's locale, the platform console stays in English, and `lib/datetime/zone.ts` reads clocks rather than
 * drawing them.
 */
const FORBIDDEN: { pattern: RegExp; use: string }[] = [
  { pattern: /\.toLocale\w*\(/, use: "formatNumber, or toLowerCase / toUpperCase" },
  { pattern: /\bIntl\.(?:NumberFormat|ListFormat|RelativeTimeFormat|Collator|PluralRules|DisplayNames)\b/, use: "the formats module" },
  { pattern: /["'`][a-z]{2,3}-[A-Z]{2}["'`]/, use: "the reader's language, never a named locale" },
  { pattern: /\.localeCompare\(/, use: "compareWords, or compareCodes for keys, ids and ISO dates" },
];

const sources = import.meta.glob<string>(
  [
    "../../**/*.{ts,tsx}",
    "!../../**/*.test.{ts,tsx}",
    "!../../test/**",
    "!../../features/platform/**",
    "!./format.ts",
    "!./languages.ts",
    "!../datetime/zone.ts",
  ],
  { query: "?raw", import: "default", eager: true },
);

describe("hard-coded locale ban", () => {
  it("formats numbers, lists and sort orders only through lib/language/format", () => {
    // An empty glob would pass anything.
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    const offenders = Object.entries(sources).flatMap(([path, source]) =>
      source.split("\n").flatMap((line, index) => {
        const broken = FORBIDDEN.find(({ pattern }) => pattern.test(line));
        return broken ? [`${path.replace(/^(\.\.\/)+/, "")}:${index + 1} — use ${broken.use}`] : [];
      }),
    );
    expect(offenders).toEqual([]);
  });

  it("catches each shape it bans, whatever the arguments", () => {
    const caught = (line: string) => FORBIDDEN.some(({ pattern }) => pattern.test(line));
    expect(
      [
        "count.toLocaleString()",
        "count.toLocaleString(undefined, { maximumFractionDigits: 1 })",
        "count.toLocaleString(navigator.language)",
        "name.toLocaleLowerCase()",
        "new Intl.NumberFormat(locale)",
        'const LOCALE = "en-GB";',
        "a.localeCompare(b)",
      ].filter((line) => !caught(line)),
    ).toEqual([]);
    expect(caught("formatNumber(count)")).toBe(false);
  });
});
