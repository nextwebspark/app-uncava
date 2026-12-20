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
const NAMES = new Set(["Uncava", "UNCAVA", "LinkedIn", "Gmail", "Outlook", "Google", "Microsoft", "Zoom", "WhatsApp", "ContactOut",
  "Apollo", "Stripe", "Recall", "AED", "USD", "GBP", "EUR", "SAR", "QAR", "KWD", "BHD", "OMR", "CSV", "PDF", "AI", "GCC", "MENA",
  "HH", "MM", "DD", "MMM", "YYYY", "AM", "PM", "GMT", "UTC",
  // The build's own name, drawn beside the version.
  "dev",
  // A language's own name is the same in every language.
  "English", "Deutsch", "Français", "Español", "Italiano", "Nederlands", "Polski", "Português"]);
/** Whole phrases that are not the catalogue's to translate. */
const PHRASES = [
  // The product's own name.
  "UNCAVA Capture",
  // English's currency names: pseudo formats as English, as it does dates.
  "UAE Dirham", "Saudi Riyal", "Qatari Riyal", "Kuwaiti Dinar", "Bahraini Dinar", "Omani Rial", "US Dollar", "British Pound", "Euro",
  // The statuses a workspace is seeded with: its own data, drawn before its catalogue loads, never translated.
  "Identified", "Contacted", "Engaged", "Interested", "Not interested", "Off-limits", "Out of scope", "Declined",
];
/** A letter only the pseudo language draws: a word holding one was catalogued. */
const ACCENTED = /[áéíöüçñšýžÅÉÍÖÜÇÑŠÝŽ]/;
/** A word with no letter pseudo accents ("wk", "hr") reads the same either way, so it proves nothing. */
const ACCENTABLE = /[aeioucnsyzAEIOUCNSYZ]/;

/** What the stub served for the screen being read; emptied before each screen. */
const served = new Set();
/** "YH" for Yara Haddad: the avatars draw the initials of the people the stub served. */
const initials = new Set();
/** "Yara" for Yara Haddad: a greeting or a list draws a person's first name alone. */
const firstNames = new Set();
const PERSON = /^\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+){1,3}$/u;
/** A field holding a person's name: their initials and first name are drawn on their own. */
const NAME_FIELD = /^(?:full|first|last)Name$|^(?:inviter|owner|lead|createdBy|person|assignee|actor|archivedBy|addedBy|invitedBy|sharer)(?:Name)?$|^names$/;
/** A record that is a person: a bare `name` on it is theirs, where on a company or a position it is not. */
const PERSON_RECORD = (record) => "email" in record || "userId" in record || "memberId" in record;

function remember(value, field = "", person = false) {
  if (typeof value === "string") {
    if (value.trim()) served.add(value.trim());
    // A person's name, for the avatars' initials: "Yara Haddad" → "YH".
    if ((NAME_FIELD.test(field) || (person && field === "name")) && PERSON.test(value.trim())) {
      const words = value.trim().split(" ");
      initials.add(`${words[0][0]}${words[words.length - 1][0]}`);
      firstNames.add(words[0]);
    }
  } else if (Array.isArray(value)) {
    value.forEach((item) => remember(item, field));
  } else if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, item]) => remember(item, key, PERSON_RECORD(value)));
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
  /(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),? )?\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?![a-z])(?: \d{4})?(?:, \d{1,2}:\d{2})?/gi,
  /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}\b/gi,
  /\b\d+[smhdw] ago\b/g,
  /\b\d+ (?:second|minute|hour|day|week|month|year)s? ago\b/g,
  /\b\d+ (?:sec|min|hr|wk|mo|yr)s? ago\b/g,
  /\b\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December)\b|\b(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}(?:, \d{4})?\b|\b(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\b/g,
  // The formats module's own words, lower-case: a capitalised one was typed by hand.
  /^(?:yesterday|just now|active now)$/g,
];
/** An example address, link or host in a placeholder is not words. */
const ADDRESS = /^\S*(?:@|\.com|\.io|localhost)\S*$/;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A wire code or a one-word key ("ADMIN", "work") is not data a screen draws as words. */
const CODE = /^[A-Z0-9_]+$|^[a-z0-9_]+$/;
/** An id: a uuid or hex run, or a long token mixing letters and digits without a hyphen. */
const ID = /^(?=.*\d)[0-9a-f-]{8,}$|^(?![A-Za-z]{3,}\d+$)(?=(?:.*\d){2})(?=.*[A-Za-z])[A-Za-z0-9]{6,}$|^(?=.*\d)\S*…\S*$/i;

/**
 * The English left in a string: every word without a pseudo accent, once the stub's data, dates and names are set
 * aside. A catalogued text's own words carry accents; what it was given as an argument does not, and is checked too.
 */
function englishIn(text) {
  // A whole string the stub served is data, even a one-word slug or key.
  if (ADDRESS.test(text) || (served.has(text) && !/^[A-Z0-9_]+$/.test(text))) return [];
  let rest = text;
  for (const shape of FORMATTED) rest = rest.replace(shape, "⟦⟧");
  const data = [...served, ...PHRASES].filter((value) => value.length >= 3 && !CODE.test(value)).sort((a, b) => b.length - a.length);
  for (const value of data) {
    if (rest.includes(value)) rest = rest.replace(new RegExp(`(^|[^A-Za-z])${escape(value)}(?![A-Za-z])`, "g"), "$1⟦⟧");
  }
  // A list's joiner between catalogued texts, data or dates is the formats module's, English in pseudo as dates are.
  rest = rest.replace(/⟧(?:,| and) ⟦/g, "⟧ ⟦").replace(/[⟦⟧·]/g, " ");
  return rest
    .split(/[\s,;:()/]+/)
    .filter((token) => token && !ID.test(token))
    .flatMap((token) => token.replace(/\d+/g, " ").match(/[A-Za-zÀ-ÿ]{2,}/g) ?? [])
    .filter((word) => ACCENTABLE.test(word) && !ACCENTED.test(word) && !NAMES.has(word) && !initials.has(word) && !firstNames.has(word));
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
      served.clear();
      initials.clear();
      firstNames.clear();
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
        const ATTRIBUTES = ["aria-label", "aria-description", "aria-valuetext", "aria-roledescription", "placeholder", "title", "alt", "label"];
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
