# Languages

Uncava speaks English, and is being translated into German and French first, then Spanish, Italian, Dutch, Polish and
Portuguese as Beta languages. English is the source: every other language is a translation of it, and a text with no
translation reads in English.

## Which languages exist

`Language` (`common/language/constant`) is the list, each with its code, its own name ("Deutsch"), the region whose
dates, numbers and plural rules it follows (`de-DE`), and a status:

- **Hidden:** still being translated. It can be picked only where `lightmove.languages.show-hidden` is on, which
  `npm run dev`, the tests and e2e turn on.
- **Beta:** offered, translated by AI and marked "Beta" wherever it is picked.
- **Offered:** fully offered.

Adding a language is a constant there, its catalogue files and a glossary column; no other code. The SPA's
`lib/language/languages.ts` mirrors the list, and `languages.test.ts` holds the two together. Arabic is not on it until
right-to-left layouts exist; an `ar` stored by the earlier picker reads as not chosen.

`GET /api/v1/languages` (public, since the sign-in pages offer a language) answers the languages shown in the
deployment, English first.

## Which language a person reads

- **A member:** their own choice (Settings → Profile), else their workspace's (Settings → General, an admin's), else
  English. `LanguagePreferenceService` is the one place that order lives; `/me` carries the result as
  `language {effective, own, workspace}`, as it carries `dateTime`.
- **Before sign-in:** the language this browser last showed (`lm.language`), else the first of its own languages that
  is offered to everyone; the page's switcher overrides that. After sign-in, `/me` decides.
- **A screen's request:** `apiClient` sends `Accept-Language` with the language the screen shows, and
  `Languages.fromAcceptLanguage` reads it.
- **On the screen:** `lib/language/languageStore` holds the language and its translations and sets `<html lang>`. A
  page is drawn in one language from its first paint to its last, so a new language takes effect with a fresh load of
  the page: at once for a person's own choice (Profile, Settings → General, the sign-in switcher), and at the next
  navigation for one that arrives with a sign-in (`LanguageBoundary`), so a page mid-way through one-time work, such as
  redeeming a link, finishes first and the destination is never drawn in the old language. The first paint waits for
  the remembered language's file (three seconds at most, then English, and the next load tries again). A language
  whose file did not arrive, or a browser that keeps nothing, asks for no further load, so no click reloads twice.
  On a browser's first sign-in the first screen is still the browser's language; the next navigation brings the
  account's. An e2e case for another language seeds `lm.language` before it signs in.
- **An email:** its recipient's language, resolved when it is sent, never the sender's.

A stored code naming no language shown in the deployment reads as not chosen, so a language can be hidden again without
anyone being stranded in it. Language and formats are separate settings: dates and times follow Date and time.

Settings → General's Language card and Settings → Profile's Language row are drawn only once a language besides
English is shown (`offersLanguageChoice`). The sign-in switcher is drawn only with two languages to choose between,
counting the one a page reads in that is no longer shown, so a reader can always leave it.

## Texts are ICU messages

A text with nothing but `{name}` placeholders is filled exactly as it always was. A text that needs more is an ICU
message (`WordingMessages` and ICU4J on the server, `intl-messageformat` in `lib/wording/wording.ts` on the web), where
three more things are allowed:

- `{count, plural, one {…} other {…}}`, where each language brings its own plural categories (Polish needs `one`, `few`,
  `many` and `other`);
- `{mode, select, agency {…} other {…}}`, so a translation can choose a noun by the workspace's mode where German or
  French grammar changes the word (`Wording.WORKSPACE_MODE`);
- an apostrophe quotes only before a brace, so "didn't" stays as written and `'{{'` writes a literal brace.

Numbered arguments and other formats (`number`, `date`) are refused: a value arrives already formatted. An edit in
Platform → Wording stays plain until every surface formats ICU, and a translation whose values do not fit (a plural
given no number) gives way to the English.

`module.rich(key, values, tags)` draws a text whose words wrap markup (`Reach <b>{name}</b> today.`) through the
functions it is given, so a sentence split by a link or a bold name moves into the catalogue whole.

## Every word in a catalogue

Every word a screen draws lives in its feature's `wording.ts`, so it can be translated. Sentences keep their kinds
(error, toast, empty state, description, help, dialog, banner), which Platform → Wording may reword. A control's own
words (a button, a label, a placeholder, a title, an option, a column head, a tab) are kind `control`: they are in
`web.catalogue.json` for translators, and the API never loads them, so nothing offers or overrides them.

- A module-level table's text (a status's label, a section's name) is a getter, `get label() { return w.text(…); }`:
  a text read at import would be English, since the reader's language loads after the modules do.
- A count's noun is an ICU plural, `{count, plural, one {# change} other {# changes}}`, never a ternary on `=== 1`;
  `#` reads in the language's number format, so an English count of a thousand or more now has its comma.
- Words split by markup are one text with tags, drawn by `rich()`: `New to Uncava? <link>Create an account</link>`.
- A value the API stores rather than words a reader reads (a notice period, a seniority token) stays English, is
  marked `@untranslated` in its declaration's doc comment, and is drawn through a helper (`noticePeriodText`,
  `seniorityText`) that gives the reader's words for it.
- A schema's message is read when it is shown (`error: () => w.text(…)`), since a schema is often built at import.
- A sentence is one text, its counts inside it: `{count, plural, one {# person still match} other {# people still
  match}}`, never a counted noun from another text dropped into it, and never a translation re-cased or sliced in code.
  A noun that changes by case (an account, a mailbox) is chosen inside the sentence, `{connects, select, …}`.
- `src/lib/language/englishRatchet.test.ts` counts, file by file, what is still written in code: JSX text, text props,
  label-table values, a text-named default, a capitalised `??` fallback, an announcement, a drawn choice, a plural
  chosen in code, any other sentence or capitalised phrase returned, pushed or passed on (`` `created ${day}` ``,
  `"No statuses yet"`), and any worded piece drawn beside a value (`name + " (removed)"`) — but not a comparison, a
  case, a key, a class list, a CSS selector, an error's or a log's text.
  Brand names and `@untranslated` declarations, functions and properties are not counted. Counts only go down, and
  L2 takes them to zero outside the platform console, which stays in English.

## Numbers, dates and sort order

`apps/web/src/lib/language/format.ts` is the one place a locale is named (`hardCodedLocale.test.ts` refuses one
anywhere else, and a bare `toLocaleString()` or `localeCompare`). Numbers, compact figures, dollars, lists, "5 minutes
ago", month and weekday names and alphabetical order follow the reader's language, through `Intl` and the manifest's
format locale. English keeps its long-standing shapes ("Sep", "24m ago", "$1.2B"); compact figures read "1.2K", "1.2M"
in English. A day-first month-named date takes the language's own order and marks ("04. Dez. 2026", "04 déc. 2026");
a month-first format is the person's own choice and keeps its order with the language's names ("Dez 4, 2026"); a date of
digits only follows the person's date format, which since V291 includes the dotted 04.12.2026. Keys, ids and ISO dates
sort by `compareCodes`, the same in every language. A field that shows a `formatNumber` figure reads what is typed back
through `plainFigure`, so a German "420.000" stays 420000. A format runs when drawn, never at import, which is before the
reader's language is known. The platform console stays in English, its figures too; the server's dates take the
language in L3; and English words around a figure ("filed just now", the inbox's "3h", "2D") move with the rest of the
text in L2.

## Translations

English ships compiled in, as before. A translation lives beside it, one file per language and surface, key →
`{text, from}`, where `from` is the first twelve characters of the SHA-256 of the English it was translated from:

- the screens: `apps/web/src/locales/<language>.json`, a lazy chunk a reader downloads only for their own language;
- emails and reports: `apps/api/src/main/resources/wording/<language>/{email,report}.json` (`WordingTranslation`).

A model translates them and a second, separate one checks them (the `translation` skill; `docs/translation-style.md`;
the glossary's "In other languages"). `npm run wording:translations -- status | todo | apply` lists what a language
lacks and writes what was translated. `src/locales/translations.test.ts` refuses a translation that breaks a message,
names an argument the English lacks, misses a plural category the language needs, runs a third past the English's limit,
uses the familiar form of address, skips a glossary term or is the English untranslated; and it demands every text, from
the English as it is now, of a language not hidden. Every change to English text therefore translates it in the same
PR.

The pseudo language (`?pseudo=1`, off with `?pseudo=0`) shows English accented and a third longer between ⟦ ⟧, so a
text no catalogue holds and a layout German will break show at a glance. It lasts for the tab that turned it on, is
never stored on an account, and the server reads it as English.

`Wording.text(key, language)` serves a translation while it parses and names no argument the English lacks beyond
`mode`; otherwise, or with none, the English serves. A translation of older English still serves, and the checks list it
as outdated.
