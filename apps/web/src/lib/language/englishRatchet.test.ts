import ts from "typescript";
import { describe, expect, it } from "vitest";
import baseline from "./englishRatchet.baseline.json";

/**
 * Every word a screen draws comes from a catalogue, so it can be translated (`docs/languages.md`): JSX text, a text
 * prop, a label table's value and a plural ternary written in code are counted per file, and counts only go down.
 * Rewrite the baseline with
 *   UPDATE_ENGLISH_BASELINE=1 npx vitest run src/lib/language/englishRatchet.test.ts
 * The platform console stays in English, a language's own name stays its own, and the formats module keeps the
 * English month and weekday names English formats are drawn with. A value the API stores rather than words a reader
 * reads (a wire token) is marked `@untranslated` in its declaration's doc comment, and is not counted.
 */
const sources = import.meta.glob<string>(
  [
    "../../**/*.{ts,tsx}",
    "!../../**/*.test.{ts,tsx}",
    "!../../test/**",
    "!../../features/*/test/**",
    "!../../features/platform/**",
    // The consent, privacy-request and hosted-notice pages speak the candidate's language, which L4 brings.
    "!../../features/privacy/**",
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
  "question",
  "findingLabel",
]);
/** Names that read the same in every language, counted nowhere. */
const BRANDS = new Set([
  "Uncava",
  "UNCAVA Capture",
  "LinkedIn",
  "Apollo",
  "ContactOut",
  "Google",
  "Microsoft",
  "Outlook",
  "Gmail",
  "Chrome",
  "WhatsApp",
  "Recall",
  "Recall.ai",
  "Zoom",
  "Entra",
]);

/** A parameter or prop named for words, whose default is drawn: `cancelLabel = "Cancel"`. */
const TEXT_NAME = /^(label|title|placeholder|heading|eyebrow|message|hint|noun|plural|singular|caption|tooltip|description|aria-label|ariaLabel|emptyText|noMatch)$|(Label|Title|Text|Placeholder|Heading|Message|Hint)$/;
/** Calls whose argument a reader hears or sees: a live-region announcement, a status line. */
const DISPLAY_CALLEE = /^(announce|setAnnouncement|setMessage|setStatusText|setNotice|setHint|alert|confirm)$/;
/** Properties that hold a value the code reads, never words, whatever their neighbours hold. */
const VALUE_NAMES =
  /^(value|id|key|keys|shortcut|slug|code|type|kind|href|to|path|route|icon|tone|variant|status|mode|trigger|field|column|sort|order|role|scope|provider|currency|format|locale|language|testId|query|param|size|density|align|side|placement|color|method)$/;
const TEXT_PROPERTIES =
  /^(label|title|description|hint|placeholder|heading|eyebrow|subtitle|caption|tooltip|detail|sub|help|text|message|noun|verb|empty|cta)$|(Label|Title|Text|Hint|Description|Heading|Placeholder)$/;

/** Words a reader reads, in a place they are drawn: not a CONSTANT, a class list or a dotted, slashed or snake key. */
function hasWords(text: string): boolean {
  if (/^(null|true|false|undefined|NaN)$/.test(text.trim())) return false;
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

/** At least two of an object's values, and most of them, read as labels: a table of labels, whatever its keys. */
function isLabelTable(object: ts.ObjectLiteralExpression): boolean {
  const values = object.properties.filter(ts.isPropertyAssignment).map((property) => property.initializer);
  const labels = values.filter(
    (value) => isLiteral(value) && /^[A-Z]/.test(value.getText().slice(1)) && hasWords(value.getText().slice(1, -1)),
  );
  return labels.length >= 2 && labels.length * 2 > values.length;
}

/** Whether a literal holds words a reader is shown rather than a value the code reads. */
function isDrawnLiteral(node: ts.Node): boolean {
  const parent = node.parent;
  if (ts.isBinaryExpression(parent) && parent.right === node) {
    const operator = parent.operatorToken.kind;
    if (operator === ts.SyntaxKind.QuestionQuestionToken || operator === ts.SyntaxKind.BarBarToken) {
      return /^[A-Z]/.test(node.getText().slice(1)) || /\w \w/.test(node.getText());
    }
  }
  if ((ts.isParameter(parent) || ts.isBindingElement(parent)) && parent.initializer === node) {
    const name = (ts.isBindingElement(parent) && parent.propertyName ? parent.propertyName : parent.name).getText();
    return TEXT_NAME.test(name.replace(/["']/g, ""));
  }
  // A form's field errors: setErrors({ dashboard: "Choose a dashboard" }).
  if (
    ts.isPropertyAssignment(parent) &&
    ts.isObjectLiteralExpression(parent.parent) &&
    ts.isCallExpression(parent.parent.parent) &&
    /^set(Errors?|FieldErrors?)$/.test(parent.parent.parent.expression.getText())
  ) {
    return true;
  }
  if (ts.isCallExpression(parent) && parent.arguments.includes(node as ts.Expression)) {
    return DISPLAY_CALLEE.test(parent.expression.getText().split(".").pop() ?? "");
  }
  // A choice drawn as a child or a text attribute: `{done ? "Saved" : "Saving…"}`. A plural is counted once, as one.
  if (ts.isConditionalExpression(parent) && parent.condition !== node && !/(===|!==)\s*1\b/.test(parent.condition.getText())) {
    for (let up: ts.Node = parent; up; up = up.parent) {
      if (ts.isJsxExpression(up)) {
        const holder = up.parent;
        return ts.isJsxElement(holder) || ts.isJsxFragment(holder) || (ts.isJsxAttribute(holder) && TEXT_ATTRIBUTES.has(holder.name.getText()));
      }
      if (!ts.isConditionalExpression(up) && !ts.isParenthesizedExpression(up)) return false;
    }
  }
  return false;
}

/**
 * Calls whose string arguments the code reads, never a reader: errors, logs, storage, matching and building values.
 * `formatJustNow` takes the English it keeps in English; every other language reads Intl's own words.
 */
const NOT_SHOWN_CALLEE =
  /^(formatJustNow|cn|clsx|console\.\w+|Error|TypeError|RangeError|fetch|JSON\.\w+|localStorage\.\w+|sessionStorage\.\w+|require|URL|RegExp|document\.\w+|window\.(?!confirm|alert|prompt)\w+|matchMedia|encodeURIComponent|invariant|navigate|setSearchParams|CustomEvent|Event|Blob|(?:[\w$]+\.)+(querySelector|querySelectorAll|matchMedia|addEventListener|removeEventListener|setAttribute|getAttribute|startsWith|endsWith|includes|split|replace|replaceAll|indexOf|join|test|match|has|get|delete|postMessage|text|rich|dispatchEvent|download|createElement|closest|searchParams\.set|headers\.set|localStorage\.setItem|sessionStorage\.setItem))$/;
/** Attributes holding a value the browser or the code reads. */
const VALUE_ATTRIBUTES =
  /^(className|class|href|to|id|key|type|name|role|data-[\w-]+|style|src|d|viewBox|fill|stroke|htmlFor|form|accept|autoComplete|inputMode|pattern|rel|target|method|action|lang|dir|value|defaultValue)$/;
/** Properties whose lower-case token is a value the code reads, beside VALUE_NAMES. */
const VALUE_PROPERTIES =
  /^(className|queryKey|mutationKey|accept|pattern|name|event|channel|reason|source|category|purpose|via|unit)$/;
/** Properties holding a value whatever its case: `value: "Europe"` is stored, its label beside it is drawn. */
const STRICT_VALUE_PROPERTIES = /^(value|id|key|code|slug|href|to|path|route|testId|queryKey|mutationKey)$/;
/** A name for a class list or a CSS selector: `const BADGE_CLASS = "flex items-center"`. */
const CLASS_OR_SELECTOR_NAME = /(class(es|Name)?|selector|focusable)$/i;

/** Utility classes and CSS selectors read as words: "invisible absolute top-0", "button, a[href], [role='button']". */
const UTILITY_WORDS = new Set(["flex", "grid", "block", "inline", "hidden", "invisible", "visible", "absolute", "relative", "fixed",
  "sticky", "static", "transition", "truncate", "border", "rounded", "shadow", "underline", "italic", "uppercase", "lowercase",
  "capitalize", "grow", "shrink", "contents", "isolate", "container", "group", "peer", "sr-only", "outline", "ring"]);
function isClassesOrSelector(text: string): boolean {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.every((token) => UTILITY_WORDS.has(token) || /[-:/[\]]/.test(token))) return true;
  return /^(\[[^\]]+\]|[a-z]+(\[[^\]]+\])?)(,\s*(\[[^\]]+\]|[a-z]+(\[[^\]]+\])?))+$/.test(text);
}

/** Inside a class list: a className attribute, a cn() call, or a name for classes. */
function inClassList(node: ts.Node): boolean {
  for (let up: ts.Node | undefined = node.parent; up && !ts.isSourceFile(up); up = up.parent) {
    if (ts.isJsxAttribute(up)) return /^(className|class)$/.test(up.name.getText());
    if (ts.isCallExpression(up) && /^(cn|clsx|cx|twMerge)$/.test(up.expression.getText())) return true;
    if ((ts.isVariableDeclaration(up) || ts.isPropertyAssignment(up) || ts.isParameter(up)) && CLASS_OR_SELECTOR_NAME.test(up.name.getText())) {
      return true;
    }
    if (ts.isBlock(up) || ts.isFunctionLike(up)) return false;
  }
  return false;
}

/**
 * Words anywhere else a reader may meet them: a sentence or a capitalised phrase, returned, joined, pushed or passed
 * on (`\`created ${date}\``, `"No statuses yet"`). A comparison, a case, a key or a value the code reads is not.
 */
function isProse(node: ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateExpression): boolean {
  const parent = node.parent;
  const callee = ts.isCallExpression(parent) || ts.isNewExpression(parent) ? parent.expression.getText() : null;
  const text = (
    ts.isTemplateExpression(node) ? node.head.text + node.templateSpans.map((span) => ` {x} ${span.literal.text}`).join("") : node.text
  )
    .replace(/\s+/g, " ")
    .trim();
  const comparison =
    ts.isBinaryExpression(parent) &&
    [
      ts.SyntaxKind.EqualsEqualsEqualsToken,
      ts.SyntaxKind.ExclamationEqualsEqualsToken,
      ts.SyntaxKind.EqualsEqualsToken,
      ts.SyntaxKind.ExclamationEqualsToken,
      ts.SyntaxKind.InKeyword,
    ].includes(parent.operatorToken.kind);
  const valueProperty =
    ts.isPropertyAssignment(parent) &&
    (VALUE_NAMES.test(parent.name.getText().replace(/["']/g, "")) || VALUE_PROPERTIES.test(parent.name.getText().replace(/["']/g, ""))) &&
    /^[a-z][a-z0-9_.:-]*$/.test(text);
  const headerValue =
    ts.isPropertyAssignment(parent) && /^["']?(Authorization|Accept|[A-Z][\w]*-[\w-]+)["']?$/.test(parent.name.getText());
  const errorConstructor =
    callee === "super" && ts.isClassLike(ts.findAncestor(node, ts.isClassLike) ?? node) &&
    /\bError\b/.test(ts.findAncestor(node, ts.isClassLike)?.heritageClauses?.map((clause) => clause.getText()).join(" ") ?? "");
  // One token with a capital inside it is a name the code reads: "ApiRequestError", "ETag", "X-Correlation-Id".
  const codeName = /^\S+$/.test(text) && (/.[A-Z]/.test(text) || /^[A-Z0-9_-]+$/.test(text));
  const skipped =
    codeName ||
    isClassesOrSelector(text) ||
    text.startsWith("Bearer ") ||
    headerValue ||
    errorConstructor ||
    inClassList(node) ||
    (ts.isPropertyAssignment(parent) && STRICT_VALUE_PROPERTIES.test(parent.name.getText().replace(/["']/g, ""))) ||
    ts.isTaggedTemplateExpression(parent) ||
    ts.isLiteralTypeNode(parent) ||
    (ts.isPropertyAssignment(parent) && parent.name === node) ||
    ts.isComputedPropertyName(parent) ||
    ts.isElementAccessExpression(parent) ||
    ts.isJsxAttribute(parent) ||
    (ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent) && VALUE_ATTRIBUTES.test(parent.parent.name.getText())) ||
    comparison ||
    ts.isCaseClause(parent) ||
    // A count's two nouns are counted once, as the choice.
    (ts.isConditionalExpression(parent) && /(===|!==)\s*1\b/.test(parent.condition.getText())) ||
    (callee !== null && NOT_SHOWN_CALLEE.test(callee)) ||
    valueProperty;
  // A template's words stand apart from its values: `${width}px` and `rename-${id}` are values, `created ${day}` is not.
  const apart =
    !ts.isTemplateExpression(node) ||
    (node.head.text + node.templateSpans.map((span) => `\u0000${span.literal.text}`).join(""))
      .split(/\s+/)
      .some((token) => /^[("“'‘]?[A-Za-z][A-Za-z'’-]+[)"”'’]?[.,;:!?…]?$/.test(token));
  // Words a screen draws beside a value: a JSX child, a branch inside one, or a piece joined with `+` (" (removed)").
  let drawnBeside = ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.PlusToken;
  for (let up: ts.Node = parent; !drawnBeside && up; up = up.parent) {
    if (ts.isJsxExpression(up)) {
      drawnBeside = ts.isJsxElement(up.parent) || ts.isJsxFragment(up.parent);
      break;
    }
    if (!ts.isConditionalExpression(up) && !ts.isBinaryExpression(up) && !ts.isParenthesizedExpression(up)) break;
    if (ts.isConditionalExpression(up) && up.condition === node) break;
  }
  return (
    !skipped &&
    apart &&
    hasWords(text) &&
    !BRANDS.has(text) &&
    (drawnBeside ||
      /^[A-Z]/.test(text) ||
      /[A-Za-z]{2,}[^{}]* [^{}]*[A-Za-z]{2,}/.test(text.replace(/\{x\}/g, "")) ||
      ts.isTemplateExpression(node))
  );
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
    if (ts.isVariableStatement(node) && ts.getJSDocTags(node.declarationList.declarations[0]).some((tag) => tag.tagName.text === "untranslated")) {
      return;
    }
    if (ts.isFunctionDeclaration(node) && ts.getJSDocTags(node).some((tag) => tag.tagName.text === "untranslated")) {
      return;
    }
    if (ts.isJsxText(node)) {
      const text = node.text.replace(/\s+/g, " ").trim();
      if (text && hasWords(text) && !BRANDS.has(text)) count += 1;
    } else if (ts.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.getText()) && node.initializer) {
      const value = node.initializer;
      const literal = ts.isStringLiteral(value)
        ? value
        : ts.isJsxExpression(value) && value.expression && isLiteral(value.expression)
          ? value.expression
          : null;
      const text = literal?.getText().slice(1, -1) ?? "";
      if (literal && hasWords(text) && !BRANDS.has(text)) {
        count += 1;
        return;
      }
    } else if (ts.isPropertyAssignment(node) && isLiteral(node.initializer)) {
      const name = node.name.getText().replace(/["']/g, "");
      const text = node.initializer.getText().slice(1, -1);
      const inLabelTable = ts.isObjectLiteralExpression(node.parent) && isLabelTable(node.parent);
      // `kind: "call"`, `value: "objected"`: a value the code reads. `role: "This role"` is words.
      const value = VALUE_NAMES.test(name) && /^[a-z][a-z0-9_-]*$/.test(text);
      const drawn = !value && (TEXT_PROPERTIES.test(name) || inLabelTable);
      if (drawn && hasWords(text) && !BRANDS.has(text) && !looksLikeClassList(text)) {
        count += 1;
        return;
      }
    } else if (ts.isConditionalExpression(node) && /(===|!==)\s*1\b/.test(node.condition.getText())) {
      // A count's noun chosen in code, literal or not: `n === 1 ? noun : plural`.
      const branches = [node.whenTrue, node.whenFalse];
      const wordLike = (branch: ts.Expression) =>
        isLiteral(branch) || ts.isIdentifier(branch) || ts.isPropertyAccessExpression(branch);
      // At least one branch reads as words: `ways.length === 1 ? ways[0].id : ""` picks a value.
      const words = (branch: ts.Expression) =>
        isLiteral(branch) ? /[A-Za-z]{2}/.test(branch.getText()) : !/(\bid|Id|value|key|code|count|length)$/.test(branch.getText());
      if (branches.every(wordLike) && branches.some(words) && !branches.every((branch) => ts.isIdentifier(branch) && /^(true|false|undefined)$/.test(branch.text))) {
        count += 1;
        return;
      }
    } else if (isLiteral(node) && isDrawnLiteral(node) && hasWords(node.getText().slice(1, -1)) && !BRANDS.has(node.getText().slice(1, -1))) {
      count += 1;
      return;
    } else if (isLiteral(node) && isProse(node)) {
      count += 1;
      return;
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

  it("counts what it is meant to, and leaves a value the API stores", () => {
    const sample = `
      /** @untranslated The token the API stores. */
      const TOKENS = { BOARD: "Board", C_SUITE: "C-Suite" };
      const LABELS = { BOARD: "Board member", C_SUITE: "Chief officer" };
      export function Bar({ cancelLabel = "Cancel", count }: { cancelLabel?: string; count: number }) {
        return <p title={count === 1 ? "One item" : "Many items"}>Uncava{count === 1 ? "item" : "items"}</p>;
      }`;
    // The two labels, the default, the attribute's plural and the child's plural.
    expect(englishIn("sample.tsx", sample)).toBe(5);
  });

  it("counts words returned or composed in code, and leaves what the code compares, logs or reads", () => {
    const sample = `
      export function metaOf(date: string, kind: string): string {
        if (kind === "Some Value") throw new Error("Unknown kind of thing");
        const parts = [\`created \${date}\`, { kind: "call" }.kind];
        parts.push(\`\${parts.length} still match\`);
        return parts.length ? parts.join(" · ") : "No statuses yet";
      }`;
    // Two templates and the returned sentence.
    expect(englishIn("sample.ts", sample)).toBe(3);
    const drawn = `export const Row = ({ name, removed }: { name: string; removed: boolean }) => <p>{name + (removed ? " (removed)" : "")}{removed && " · retired"}</p>;`;
    expect(englishIn("sample.tsx", drawn)).toBe(2);
  });
});
