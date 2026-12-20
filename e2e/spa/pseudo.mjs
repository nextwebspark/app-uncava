/**
 * The pseudo-language sweep: every screen in the pseudo language, and every word on it that is not.
 *
 * Every catalogued text draws accented and between ⟦ ⟧ in pseudo, so a visible word without either is English that
 * skipped the catalogue — or data the API sent, which the sweep recognises because it served it. Like the responsive
 * sweep it stubs `/api/v1`, so it runs against a bare `npm run dev -w apps/web`.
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

/** Names no language translates: the product, the vendors, and the words the console itself never offers. */
const NAMES = new Set(["Uncava", "LinkedIn", "Gmail", "Outlook", "Google", "Microsoft", "Zoom", "WhatsApp", "ContactOut", "Apollo",
  "Stripe", "Recall", "AED", "USD", "GBP", "EUR", "SAR", "QAR", "KWD", "BHD", "OMR", "CSV", "PDF", "AI", "OK", "GCC", "MENA"]);
const MARKED = /[⟦⟧áéíöüçñšýžÅÉÍÖÜÇÑŠÝŽ]/;

const served = new Set();
function remember(value) {
  if (typeof value === "string") {
    if (value.trim()) served.add(value.trim());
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

/** Whether a visible string is data the API sent: the whole of one served value, or a piece of one. */
function isServed(text) {
  if (served.has(text)) return true;
  for (const value of served) if (value.includes(text) || text.includes(value)) return true;
  return false;
}

/** Dates, times and ages: pseudo formats them as English on purpose, since its point is the words. */
const FORMATTED = [
  /^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),? )?\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?: \d{4})?(?:, \d{2}:\d{2})?$/,
  /^\d+[smhdw] ago$/,
  /^\d{1,2}:\d{2}$/,
];
/** An example address, link or host in a placeholder is not words. */
const ADDRESS = /^\S*(?:@|\.com|\.io|localhost)\S*$/;

function isWords(text) {
  if (FORMATTED.some((shape) => shape.test(text)) || ADDRESS.test(text)) return false;
  const words = text.match(/[A-Za-z]{2,}/g) ?? [];
  return words.some((word) => !NAMES.has(word) && !/^[A-Z]{2,4}$/.test(word));
}

const browser = await chromium.launch(EXECUTABLE_PATH ? { executablePath: EXECUTABLE_PATH } : {});
mkdirSync(new URL("./screenshots/pseudo/", import.meta.url).pathname, { recursive: true });
const report = [];
let unmarkedTotal = 0;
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
        const visible = (element) => element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const parent = node.parentElement;
          if (!parent || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(parent.tagName) || !visible(parent)) continue;
          const text = node.textContent.replace(/\s+/g, " ").trim();
          if (text) found.push(text);
        }
        for (const element of document.querySelectorAll("[aria-label], [placeholder], [title], [alt]")) {
          for (const name of ["aria-label", "placeholder", "title", "alt"]) {
            const text = element.getAttribute(name)?.replace(/\s+/g, " ").trim();
            if (text) found.push(text);
          }
        }
        return found;
      });
      const unmarked = [...new Set(seen)].filter((text) => !MARKED.test(text) && isWords(text) && !isServed(text));
      unmarkedTotal += unmarked.length;
      const ok = unmarked.length === 0;
      if (CASES) appendFileSync(CASES, `pseudo/${route.name}\t${ok ? "PASS" : "FAIL"}\tno English outside the catalogue${ok ? "" : ` -- ${unmarked.slice(0, 5).join(" | ")}`}\n`);
      console.log(`  ${ok ? "ok  " : "FAIL"} pseudo/${route.name}${ok ? "" : `  ${unmarked.length} unmarked`}`);
      for (const text of unmarked) report.push(`${route.name}\t${text}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
}
writeFileSync(REPORT, `${report.join("\n")}\n`);
console.log(`\n${unmarkedTotal} unmarked strings — ${REPORT}`);
process.exit(unmarkedTotal === 0 ? 0 : 1);
