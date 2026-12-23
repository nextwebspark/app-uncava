import { describe, expect, it } from "vitest";
// Raw, not a typed JSON import: the image's web stage type-checks the tests without apps/api beside it.
import writtenCatalogue from "../../../../../../api/src/main/resources/wording/web.catalogue.json?raw";
import { fillPlaceholders, placeholdersOf } from "../../../../lib/wording/wording";
import type { WordingEntry, WordingKind } from "../api/types";
import { highlightParts, indexWording, searchWording } from "./wordingSearch";

const webCatalogue = JSON.parse(writtenCatalogue) as {
  entries: { key: string; page: string; area: string; kind: WordingKind; text: string }[];
};

const entry = (key: string, text: string, overrides: Partial<WordingEntry> = {}): WordingEntry => ({
  key,
  page: "Positions",
  area: "Archive",
  kind: "toast",
  surface: "SCREENS",
  shippedText: text,
  liveText: null,
  servedText: text,
  status: "SHIPPED",
  placeholders: placeholdersOf(text),
  maxLength: 200,
  draft: null,
  lastChangedVersion: null,
  lastChangedBy: null,
  lastChangedAt: null,
  ...overrides,
});

const ENTRIES = [
  entry("positions.archivedToast", "{name} archived. It stays in Reports."),
  entry("units.empty", "No {unitsLower} yet. Add the first one.", { page: "Business units", area: "List" }),
  entry("errors.offline", "Couldn't reach Uncava… try again", { page: "Errors", area: "OFFLINE" }),
  entry("tasks.assigned", "{name} is assigned to {assignee} until {due}.", { page: "Tasks", area: "Modal" }),
  entry("tasks.help", "Reports read from the archived positions too.", { page: "Tasks", area: "Help" }),
];

const search = (query: string) => searchWording(indexWording(ENTRIES), query);
const keys = (query: string) => search(query).entries.map((found) => found.key);

describe("searchWording", () => {
  it("lists everything in its own order while nothing is sought", () => {
    expect(search("  ")).toEqual({ entries: ENTRIES, isClosest: false });
  });

  it("finds a text from what a reader saw, the names filled in", () => {
    expect(keys("VP Finance, EMEA archived. It stays in Reports.")[0]).toBe("positions.archivedToast");
    expect(keys("Shortlist call is assigned to Noor Rahman until 12 Mar, 14:30.")[0]).toBe("tasks.assigned");
  });

  it("reads a workspace's own words where the text has braces", () => {
    expect(keys("no business units yet")).toEqual(["units.empty"]);
    expect(keys("No clients yet")).toEqual(["units.empty"]);
  });

  it("levels curly quotes, ellipses, dashes, case and spacing", () => {
    expect(keys("couldn’t  reach uncava... TRY")).toEqual(["errors.offline"]);
  });

  it("finds each text inside a longer paste", () => {
    expect(keys("Oops. Couldn't reach Uncava… try again (code 12)")).toEqual(["errors.offline"]);
  });

  it("puts the phrase before the same words apart, and both before a place's name", () => {
    expect(keys("reports read")).toEqual(["tasks.help"]);
    expect(keys("archived positions")).toEqual(["tasks.help", "positions.archivedToast"]);
  });

  it("still finds a text by its key, and by its page and area", () => {
    expect(keys("units.empty")).toEqual(["units.empty"]);
    expect(keys("tasks modal")).toEqual(["tasks.assigned"]);
  });

  it("offers the closest texts, a slip allowed, only when nothing says it", () => {
    expect(search("archved")).toMatchObject({ isClosest: true });
    expect(keys("archved")).toContain("positions.archivedToast");
    expect(search("zebra crossing")).toEqual({ entries: [], isClosest: true });
  });

  it("finds an edit's own words and the shipped ones it replaced", () => {
    const edited = entry("a.b", "Old words", { liveText: "Fresh phrase", servedText: "Fresh phrase", status: "EDITED" });
    const index = indexWording([edited]);
    expect(searchWording(index, "fresh phrase").entries).toEqual([edited]);
    expect(searchWording(index, "old words").entries).toEqual([edited]);
  });

  it("finds every shipped screen text with words filled in, pasted as a reader sees it, among the first ten", () => {
    const catalogue = webCatalogue.entries.map((shipped) =>
      entry(shipped.key, shipped.text, { page: shipped.page, area: shipped.area, kind: shipped.kind }),
    );
    const index = indexWording(catalogue);
    const missed = catalogue
      .filter((shipped) => shipped.placeholders.length > 0 && /\p{L}{3}/u.test(shipped.shippedText.replace(/\{\w+\}/g, "")))
      .filter((shipped) => {
        const seen = fillPlaceholders(shipped.shippedText, Object.fromEntries(shipped.placeholders.map((name, at) => [name, `Zed ${at + 7}`])));
        return !searchWording(index, seen).entries.slice(0, 10).includes(shipped);
      });
    expect(missed.map((shipped) => shipped.key)).toEqual([]);
  });
});

describe("highlightParts", () => {
  const marked = (text: string, query: string) => highlightParts(text, query).filter((part) => part.found).map((part) => part.text);

  it("marks the phrase as the text writes it", () => {
    expect(marked("Couldn’t reach Uncava… try again", "couldn't reach uncava...")).toEqual(["Couldn’t reach Uncava…"]);
  });

  it("marks each word when the phrase is not there, and never the middle of a word", () => {
    expect(marked("Add it to the edit", "edit it")).toEqual(["it", "edit"]);
  });

  it("takes a search of symbols as text", () => {
    expect(marked("Save (draft) [now]", "(draft) [")).toEqual(["(draft) ["]);
    expect(highlightParts("Save", "")).toEqual([{ text: "Save", found: false }]);
  });
});
