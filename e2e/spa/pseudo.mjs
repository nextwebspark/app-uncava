/**
 * The pseudo-language sweep: every screen in the pseudo language, and every word on it that is not.
 *
 * Every catalogued text draws accented and between ⟦ ⟧ in pseudo, so a word without an accent is English that skipped
 * the catalogue — or data the API sent, which the sweep recognises because it served it. Like the responsive sweep it
 * stubs `/api/v1`, so it runs against a bare `npm run dev -w apps/web`.
 *
 * A smoke sweep, not a proof: it reads each screen at rest — no dialog, drawer, toast or menu opened — and only the
 * screens in screens.mjs. Text a screen draws only once something is clicked is not seen.
 *
 *   node e2e/spa/pseudo.mjs [baseUrl]
 */

import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { payloadFor } from "./responsive-fixtures.mjs";
import { ROUTES } from "./screens.mjs";

const WEB = process.argv[2] ?? process.env.WEB ?? "http://localhost:5173";
const EXECUTABLE_PATH = process.env.CHROMIUM_PATH;
const REPORT = new URL("./screenshots/pseudo/unmarked.txt", import.meta.url).pathname;
const CASES = process.env.RUN_DIR ? `${process.env.RUN_DIR}/cases.tsv` : null;

/** Names no language translates: the product, the vendors, codes and units printed as they are. */
const NAMES = new Set(["Uncava", "LinkedIn", "Gmail", "Outlook", "Google", "Microsoft", "Zoom", "WhatsApp", "ContactOut", "Apollo",
  "Stripe", "Recall", "AED", "USD", "GBP", "EUR", "SAR", "QAR", "KWD", "BHD", "OMR", "CSV", "PDF", "AI", "OK", "GCC", "MENA",
  "HH", "MM", "DD", "MMM", "YYYY", "AM", "PM", "GMT", "UTC", "UNCAVA", "Capture",
  // A language's own name is the same in every language.
  "English", "Deutsch", "Français", "Español", "Italiano", "Nederlands", "Polski", "Português",
  // English's currency names: pseudo formats as English, as it does dates.
  "UAE", "Dirham", "Saudi", "Riyal", "Qatari", "Kuwaiti", "Dinar", "Bahraini", "Omani", "Rial", "US", "Dollar", "British", "Pound", "Euro"]);
/** A letter only the pseudo language draws: a word holding one was catalogued. */
const ACCENTED = /[áéíöüçñšýžÅÉÍÖÜÇÑŠÝŽ]/;
/** A word with no letter pseudo accents ("wk", "hr") reads the same either way, so it proves nothing. */
const ACCENTABLE = /[aeioucnsyzAEIOUCNSYZ]/;

/** The statuses a workspace is seeded with: its own data, drawn before its catalogue loads, never translated. */
const SEEDED_STATUSES = ["Identified", "Contacted", "Engaged", "Interested", "Not interested", "Off-limits", "Out of scope", "Declined"];
const served = new Set(SEEDED_STATUSES);
/** "YH" for Yara Haddad: the avatars draw the initials of the people the stub served. */
const initials = new Set();
function remember(value) {
  if (typeof value === "string") {
    if (value.trim()) served.add(value.trim());
    const words = value.trim().split(/\s+/).filter((word) => /^[A-Za-z]/.test(word));
    if (words.length >= 2) initials.add(`${words[0][0]}${words[words.length - 1][0]}`.toUpperCase());
  } else if (Array.isArray(value)) {
    value.forEach(remember);
  } else if (value && typeof value === "object") {
    Object.values(value).forEach(remember);
  }
}

async function stubApi(context, { signedIn = true } = {}) {
  await context.route("**/api/v1/**", async (route) => {
    const { pathname, search } = new URL(route.request().url());
    if (!signedIn && pathname.endsWith("/auth/refresh")) {
      await route.fulfill({
        status: 401,
        contentType: "application/problem+json",
        body: JSON.stringify({ type: "about:blank", status: 401, code: "UNAUTHENTICATED" }),
      });
      return;
    }
    const payload = payloadFor(pathname, search);
    remember(payload);
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(payload) });
  });
}

/** Dates, times and ages, wherever they sit in a string: pseudo formats them as English on purpose. */
const FORMATTED = [
  /(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),? )?\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?: \d{4})?(?:, \d{1,2}:\d{2})?/gi,
  /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}\b/gi,
  /\b\d+[smhdw] ago\b/g,
  /\b\d+ (?:second|minute|hour|day|week|month|year)s? ago\b/g,
  /^(?:yesterday|just now|active now)$/gi,
];
/** An example address, link or host in a placeholder is not words. */
const ADDRESS = /^\S*(?:@|\.com|\.io|localhost)\S*$/;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What is left of a string once the catalogue's words and the API's data are taken out: English, if any. */
function englishIn(text) {
  if (ADDRESS.test(text)) return [];
  // A list's joiner between two catalogued texts is the formats module's, English in pseudo as dates are.
  let rest = text.replace(/⟧(?:,| and) ⟦/g, "⟧ ⟦");
  // Innermost first: a catalogued text can hold others.
  for (let before = ""; before !== rest; ) {
    before = rest;
    rest = rest.replace(/⟦[^⟦⟧]*⟧/g, " ");
  }
  for (const shape of FORMATTED) rest = rest.replace(shape, " ");
  // A value the stub served, whole words only and long enough to be data rather than a code like "en" or "M".
  for (const value of [...served].filter((one) => one.length >= 3).sort((a, b) => b.length - a.length)) {
    if (rest.includes(value)) rest = rest.replace(new RegExp(`(^|[^A-Za-z])${escape(value)}(?![A-Za-z])`, "g"), "$1 ");
  }
  return rest
    .split(/[\s·,;:()/…]+/)
    // A token holding a digit is an id, a key or a figure, not a word.
    .filter((token) => token && !/\d/.test(token))
    .flatMap((token) => token.match(/[A-Za-zÀ-ÿ]{2,}/g) ?? [])
    .filter((word) => ACCENTABLE.test(word) && !ACCENTED.test(word) && !NAMES.has(word) && !initials.has(word));
}

const browser = await chromium.launch(EXECUTABLE_PATH ? { executablePath: EXECUTABLE_PATH } : {});
mkdirSync(new URL("./screenshots/pseudo/", import.meta.url).pathname, { recursive: true });
const report = [];
let failures = 0;
try {
  for (const anonymous of [true, false]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await stubApi(context, { signedIn: !anonymous });
    const page = await context.newPage();
    for (const route of ROUTES.filter((one) => Boolean(one.anonymous) === anonymous)) {
      const url = new URL(route.path, WEB);
      url.searchParams.set("pseudo", "1");
      await page.goto(url.href, { waitUntil: "networkidle" });
      await page.waitForTimeout(400);
      const seen = await page.evaluate(() => {
        const found = [];
        const clean = (text) => (text ?? "").replace(/\s+/g, " ").trim();
        const add = (text) => {
          const cleaned = clean(text);
          if (cleaned) found.push(cleaned);
        };
        const visible = (element) => element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const parent = node.parentElement;
          if (!parent || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(parent.tagName)) continue;
          // Options and an SVG's title are read without being drawn.
          if (visible(parent) || parent.closest("option, title")) add(node.textContent);
        }
        add(document.title);
        const ATTRIBUTES = ["aria-label", "aria-description", "aria-valuetext", "aria-roledescription", "placeholder", "title", "alt"];
        for (const element of document.querySelectorAll(ATTRIBUTES.map((name) => `[${name}]`).join(", "))) {
          for (const name of ATTRIBUTES) add(element.getAttribute(name));
        }
        for (const input of document.querySelectorAll('input[type="button"], input[type="submit"]')) add(input.value);
        // Descriptions a screen reader is pointed at are often hidden from sight.
        for (const element of document.querySelectorAll("[aria-describedby], [aria-labelledby]")) {
          for (const id of `${element.getAttribute("aria-describedby") ?? ""} ${element.getAttribute("aria-labelledby") ?? ""}`.split(/\s+/)) {
            if (id) add(document.getElementById(id)?.textContent);
          }
        }
        return found;
      });
      const pseudoSeen = seen.some((text) => text.includes("⟦"));
      const unmarked = [...new Set(seen)].map((text) => [text, englishIn(text)]).filter(([, words]) => words.length > 0);
      const ok = pseudoSeen && unmarked.length === 0;
      if (!ok) failures += 1;
      const why = !pseudoSeen ? "no pseudo text drawn at all" : unmarked.slice(0, 3).map(([text]) => text).join(" | ");
      if (CASES) appendFileSync(CASES, `pseudo/${route.name}\t${ok ? "PASS" : "FAIL"}\tevery word from a catalogue${ok ? "" : ` -- ${why}`}\n`);
      console.log(`  ${ok ? "ok  " : "FAIL"} pseudo/${route.name}${ok ? "" : `  ${pseudoSeen ? `${unmarked.length} unmarked` : why}`}`);
      if (!pseudoSeen) report.push(`${route.name}\t(no pseudo text drawn)`);
      for (const [text, words] of unmarked) report.push(`${route.name}\t${words.join(" ")}\t${text}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
}
writeFileSync(REPORT, `${report.join("\n")}\n`);
console.log(`\n${failures} screens with English outside the catalogue — ${REPORT}`);
process.exit(failures === 0 ? 0 : 1);
