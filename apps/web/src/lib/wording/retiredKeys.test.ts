import { describe, expect, it } from "vitest";
import { cataloguedTexts } from "./wording";
import { RETIRED_KEYS } from "./retiredKeys";

// A key no source names is either retired on purpose, and listed, or forgotten — and a forgotten one is translated for nobody.
import.meta.glob(["../../**/wording.ts", "../errorCodes.ts"], { eager: true });
const sources = Object.values(
  import.meta.glob<string>(["../../**/*.{ts,tsx}", "!../../**/*.test.{ts,tsx}", "!../../**/wording.ts"], {
    query: "?raw",
    import: "default",
    eager: true,
  }),
).join("\n");

const unused = cataloguedTexts()
  .map((text) => text.key)
  .filter((key) => !key.startsWith("platform"))
  .filter((key) => {
    const local = key.slice(key.indexOf(".") + 1);
    return !sources.includes(`"${local}"`) && !sources.includes(`'${local}'`);
  });

describe("retired keys", () => {
  it("lists every text no screen draws, and nothing a screen still draws", () => {
    expect(unused.sort()).toEqual([...RETIRED_KEYS].sort());
  });
});
