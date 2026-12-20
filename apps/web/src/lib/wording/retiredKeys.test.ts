import { describe, expect, it } from "vitest";
import { cataloguedTexts } from "./wording";
import { RETIRED_KEYS } from "./retiredKeys";

// A key no source names is either retired on purpose, and listed, or forgotten — and a forgotten one is translated for nobody.
import.meta.glob(["../../**/wording.ts", "../errorCodes.ts"], { eager: true });
const modules = import.meta.glob<string>("../../**/wording.ts", { query: "?raw", import: "default", eager: true });
const sources = Object.values(
  import.meta.glob<string>(["../../**/*.{ts,tsx}", "!../../**/*.test.{ts,tsx}", "!../../**/wording.ts"], {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);

const exportOf = new Map<string, string>();
for (const source of Object.values(modules)) {
  for (const match of source.matchAll(/export const (\w+) = defineWording\(\s*"([^"]+)"/g)) exportOf.set(match[2], match[1]);
}

/** Used where a source that names the text's own module quotes its key. */
function used(key: string): boolean {
  const namespace = key.slice(0, key.indexOf("."));
  const local = key.slice(key.indexOf(".") + 1);
  const owner = exportOf.get(namespace);
  return sources.some((source) => (!owner || source.includes(owner)) && (source.includes(`"${local}"`) || source.includes(`'${local}'`)));
}

const unused = cataloguedTexts()
  .map((text) => text.key)
  .filter((key) => !key.startsWith("platform") && !key.startsWith("errors."))
  .filter((key) => !used(key));

describe("retired keys", () => {
  it("lists every text no screen draws, and nothing a screen still draws", () => {
    expect(unused.sort()).toEqual([...RETIRED_KEYS].sort());
  });
});
