import ts from "typescript";
import { describe, expect, it } from "vitest";
import baseline from "./englishRatchet.baseline.json";

/**
 * Every word a screen draws comes from a catalogue, so it can be translated (`docs/languages.md`): JSX text, a text
 * prop, a label table's value and a plural ternary written in code are counted per file, and counts only go down.
 * Rewrite the baseline with
 *   UPDATE_ENGLISH_BASELINE=1 npx vitest run src/lib/language/englishRatchet.test.ts
 * The platform console stays in English, a language's own name stays its own, and the formats module keeps the
 * English month and weekday names English formats are drawn with.
 */
const sources = import.meta.glob<string>(
  [
    "../../**/*.{ts,tsx}",
    "!../../**/*.test.{ts,tsx}",
    "!../../test/**",
    "!../../features/platform/**",
    "!../../**/wording.ts",
    "!../wording/**",
    "!../errorCodes.ts",
    "!./format.ts",
    "!./languages.ts",
  ],
  { query: "?raw", import: "default", eager: true },
);

const TEXT_ATTRIBUTES = new Set([
  "label",
  "placeholder",
  "title",
  "aria-label",
  "alt",
  "heading",
  "eyebrow",
  "description",
  "hint",
  "subtitle",
  "emptyText",
  "caption",
  "tooltip",
  "confirmLabel",
  "cancelLabel",
  "helper",
  "message",
  "sub",
  "detail",
  "help",
  "emptyMessage",
  "badge",
  "pill",
  "legend",
  "noun",
  "nounPlural",
  "singular",
  "plural",
  "itemLabel",
  "emptyTitle",
  "emptyBody",
  "actionLabel",
]);
const TEXT_PROPERTIES =
  /^(label|title|description|hint|placeholder|heading|eyebrow|subtitle|caption|tooltip|detail|sub|help|text|message|noun|verb|empty|cta)$|(Label|Title|Text|Hint|Description|Heading|Placeholder)$/;

/** Words a reader reads, in a place they are drawn: not a CONSTANT, a class list or a dotted, slashed or snake key. */
function hasWords(text: string): boolean {
  const tokens = text.split(/\s+/).filter(Boolean);
  const wordy = tokens.filter((token) => /^[("“'‘]?[A-Za-z][A-Za-z'’-]*[)"”'’]?[.,;:!?…]?$/.test(token)).length;
  return (
    /[A-Za-z]{2,}/.test(text) &&
    wordy > 0 &&
    wordy * 2 >= tokens.length &&
    !/^[A-Z0-9_]+$/.test(text) &&
    !looksLikeClassList(text) &&
    !/^[A-Za-z0-9]+([_./:#][A-Za-z0-9]+)+$/.test(text) &&
    !/^[a-z]+[A-Z][A-Za-z]*$/.test(text)
  );
}

/** Mostly utility classes ("px-2 text-sm hover:bg-u-raised"): lower-case tokens joined by a dash, colon, slash or bracket. */
function looksLikeClassList(text: string): boolean {
  const words = text.split(/\s+/).filter(Boolean);
  return words.filter((word) => /^!?-?[a-z0-9]+([-:/[][a-z0-9[\].%#/-]*)+$/.test(word)).length * 2 > words.length;
}

function isLiteral(node: ts.Node): node is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateExpression {
  return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node);
}

function englishIn(path: string, source: string): number {
  const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, kind);
  let count = 0;
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isJsxText(node)) {
      const text = node.text.replace(/\s+/g, " ").trim();
      if (text && hasWords(text)) count += 1;
    } else if (ts.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.getText()) && node.initializer) {
      const value = node.initializer;
      const literal = ts.isStringLiteral(value)
        ? value
        : ts.isJsxExpression(value) && value.expression && isLiteral(value.expression)
          ? value.expression
          : null;
      if (literal && hasWords(literal.getText().slice(1, -1))) count += 1;
    } else if (ts.isPropertyAssignment(node) && isLiteral(node.initializer)) {
      const name = node.name.getText().replace(/["']/g, "");
      const text = node.initializer.getText().slice(1, -1);
      const inLabelTable = /^[A-Z_]+$/.test(name) && /^[A-Z][a-z]/.test(text);
      if ((TEXT_PROPERTIES.test(name) || inLabelTable) && hasWords(text) && !looksLikeClassList(text)) count += 1;
    } else if (
      ts.isConditionalExpression(node) &&
      /(===|!==)\s*1\b/.test(node.condition.getText()) &&
      isLiteral(node.whenTrue) &&
      isLiteral(node.whenFalse)
    ) {
      count += 1;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return count;
}

/** A glob key, relative to this folder, as a path from src. */
function fromSrc(path: string): string {
  if (path.startsWith("./")) return `lib/language/${path.slice(2)}`;
  if (path.startsWith("../../")) return path.slice(6);
  return `lib/${path.slice(3)}`;
}

const current: Record<string, number> = Object.fromEntries(
  Object.entries(sources)
    .map(([path, source]) => [fromSrc(path), englishIn(path, source)] as const)
    .filter(([, count]) => count > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
);

const updating = Boolean(import.meta.env.UPDATE_ENGLISH_BASELINE);

if (updating) {
  const fs = (await import(/* @vite-ignore */ `node:${"fs"}`)) as { writeFileSync: (path: string, data: string) => void };
  fs.writeFileSync("src/lib/language/englishRatchet.baseline.json", `${JSON.stringify(current, null, 2)}\n`);
}

describe("English ratchet", () => {
  const allowed = updating ? current : (baseline as Record<string, number>);

  it("reads the screens' sources", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(500);
  });

  it("adds no English outside a catalogue, file by file", () => {
    const grown = Object.entries(current)
      .filter(([path, count]) => count > (allowed[path] ?? 0))
      .map(([path, count]) => `${path}: ${count} (was ${allowed[path] ?? 0}) — move the words into its wording.ts`);
    expect(grown).toEqual([]);
  });

  it("keeps the baseline as low as the code, so a file that lost English cannot quietly regain it", () => {
    const stale = Object.entries(allowed)
      .filter(([path, count]) => (current[path] ?? 0) < count)
      .map(([path, count]) => `${path}: ${current[path] ?? 0} (baseline ${count})`);
    expect(stale, "rerun with UPDATE_ENGLISH_BASELINE=1").toEqual([]);
  });
});
