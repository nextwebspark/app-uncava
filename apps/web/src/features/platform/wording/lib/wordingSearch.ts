import { fillPlaceholders, type WordingValues } from "../../../../lib/wording/wording";
import { vocabularyFor } from "../../../workspace/lib/vocabulary";
import type { WordingEntry } from "../api/types";

/** Fewer literal letters than this and a text says too little of its own to be recognised inside a longer paste. */
const ENOUGH_LETTERS_IN_A_PASTE = 12;
const ENOUGH_LETTERS_FOR_A_WHOLE_TEXT = 3;
const MOST_CLOSEST = 20;
const CLOSE_ENOUGH = 0.5;

const PLACEHOLDER = /\{[a-z][a-z0-9]*\}/gi;
const WORD = /[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu;

/** One way a text reads on screen, folded for comparing, with the pieces between the words filled in for a reader. */
interface Reading {
  text: string;
  literals: string[];
  letters: number;
}

interface IndexedEntry {
  entry: WordingEntry;
  readings: Reading[];
  textWords: string[];
  allWords: string[];
  where: string;
}

export type WordingIndex = readonly IndexedEntry[];

export interface WordingMatches {
  /** Best match first; every entry, in its own order, when nothing is sought. */
  entries: WordingEntry[];
  /** Nothing says what was sought: these only come near it. */
  isClosest: boolean;
}

export function indexWording(entries: readonly WordingEntry[]): WordingIndex {
  return entries.map((entry) => {
    const texts = [entry.servedText, entry.shippedText, entry.draft?.text ?? ""].filter(Boolean);
    const readings = [...new Set(texts.flatMap(asEachWorkspaceReads).map(fold))].map(readingOf);
    const textWords = [...new Set(readings.flatMap((reading) => reading.literals.flatMap(wordsOf)))];
    const where = fold(`${entry.page} ${entry.area} ${entry.key}`);
    return { entry, readings, textWords, allWords: [...textWords, ...wordsOf(where)], where };
  });
}

/**
 * Finds a text from what a person read on a screen: the names and numbers filled in for them stand for the braces, a
 * curly quote is a straight one, and with nothing saying it the closest texts are offered rather than an empty list.
 */
export function searchWording(index: WordingIndex, query: string): WordingMatches {
  const sought = fold(query);
  if (!sought) return { entries: index.map(({ entry }) => entry), isClosest: false };
  const words = wordsOf(sought);
  const letters = Math.max(1, lettersIn(sought));
  const scored = ranked(index, (indexed) => scoreOf(indexed, sought, letters, words));
  if (scored.length > 0) return { entries: scored, isClosest: false };
  return { entries: ranked(index, (indexed) => closenessOf(indexed, words)).slice(0, MOST_CLOSEST), isClosest: true };
}

/** A column's own filter: the words anywhere in it, levelled as the search levels them. */
export function holdsPhrase(text: string, phrase: string): boolean {
  return fold(text).includes(fold(phrase));
}

/** The text cut into what the search found and the rest, in order. */
export function highlightParts(text: string, query: string, within: string = text): { text: string; found: boolean }[] {
  const pattern = highlightPattern(within, query);
  if (!pattern) return [{ text, found: false }];
  // The one capturing group puts each match at an odd place in the split.
  return text
    .split(pattern)
    .map((part, index) => ({ text: part, found: index % 2 === 1 }))
    .filter((part) => part.text !== "");
}

function ranked(index: WordingIndex, score: (indexed: IndexedEntry) => number): WordingEntry[] {
  return index
    .map((indexed) => ({ entry: indexed.entry, score: score(indexed) }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((result) => result.entry);
}

function scoreOf(
  { entry, readings, textWords, allWords, where }: IndexedEntry,
  sought: string,
  letters: number,
  words: string[],
): number {
  if (entry.key.toLowerCase() === sought) return 1000;
  const best = Math.max(0, ...readings.map((reading) => readingScore(reading, sought, letters)));
  if (best > 0) return best;
  if (words.length > 0 && words.every((word) => textWords.some((held) => held.startsWith(word)))) return 300;
  if (where.includes(sought)) return 200;
  if (words.length > 0 && words.every((word) => allWords.some((held) => held.startsWith(word)))) return 100;
  return 0;
}

function readingScore(reading: Reading, sought: string, letters: number): number {
  if (reading.text === sought) return 1000;
  if (reading.text.includes(sought)) return 700 + 200 * (sought.length / reading.text.length);
  const share = Math.min(1, reading.letters / letters);
  if (reading.literals.length > 1 && reading.letters >= ENOUGH_LETTERS_FOR_A_WHOLE_TEXT && isWholeTextFilledIn(reading.literals, sought)) {
    return 600 + 300 * share;
  }
  if (reading.letters >= ENOUGH_LETTERS_IN_A_PASTE && isWithin(reading.literals, sought)) return 400 + 100 * share;
  return 0;
}

/** Literal pieces are taken leftmost first, which is enough: each gap takes anything, and never nothing. */
function isWholeTextFilledIn(literals: readonly string[], sought: string): boolean {
  const first = literals[0];
  const last = literals[literals.length - 1];
  if (!sought.startsWith(first) || !sought.endsWith(last)) return false;
  let from = first.length;
  for (const literal of literals.slice(1, -1)) {
    const at = sought.indexOf(literal, from + 1);
    if (at < 0) return false;
    from = at + literal.length;
  }
  return from + 1 <= sought.length - last.length;
}

function isWithin(literals: readonly string[], sought: string): boolean {
  let from = 0;
  for (const literal of literals) {
    const at = sought.indexOf(literal, from);
    if (at < 0) return false;
    from = at + literal.length;
  }
  return true;
}

/** How much of what was sought the text holds, a slip of one letter allowed; a longer word says more than a short one. */
function closenessOf({ allWords, textWords }: IndexedEntry, words: string[]): number {
  const telling = words.filter((word) => word.length > 2);
  const total = telling.reduce((sum, word) => sum + word.length, 0);
  if (total === 0) return 0;
  const held = telling
    .filter((word) => allWords.some((candidate) => candidate.startsWith(word) || isOneSlipAway(candidate, word)))
    .reduce((sum, word) => sum + word.length, 0);
  const share = held / total;
  return share >= CLOSE_ENOUGH ? share + 0.1 / (1 + textWords.length) : 0;
}

/** One letter added, dropped, changed or swapped with its neighbour. */
function isOneSlipAway(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  const rest = (word: string, skip: number) => word.slice(start + skip);
  return (
    rest(a, 1) === rest(b, 1) ||
    rest(a, 1) === rest(b, 0) ||
    rest(a, 0) === rest(b, 1) ||
    (a[start] === b[start + 1] && a[start + 1] === b[start] && rest(a, 2) === rest(b, 2))
  );
}

/** A screen says "business unit" or "client" where the text says {unitLower}. */
function asEachWorkspaceReads(text: string): string[] {
  const inMode = (mode: "COMPANY" | "AGENCY") => {
    const { unit, units, unitLower, unitsLower, contact, contacts, contactLower, contactsLower } = vocabularyFor(mode);
    const values: WordingValues = { unit, units, unitLower, unitsLower, contact, contacts, contactLower, contactsLower };
    return fillPlaceholders(text, values);
  };
  return [text, inMode("COMPANY"), inMode("AGENCY")];
}

function readingOf(text: string): Reading {
  const literals = text.split(PLACEHOLDER);
  return { text, literals, letters: literals.reduce((sum, literal) => sum + lettersIn(literal), 0) };
}

/** NFKC turns an ellipsis into three dots and a no-break space into a space. */
function fold(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function wordsOf(folded: string): string[] {
  return folded.match(WORD) ?? [];
}

function lettersIn(text: string): number {
  return text.match(/\p{L}/gu)?.length ?? 0;
}

function highlightPattern(text: string, query: string): RegExp | null {
  const sought = fold(query);
  if (!sought) return null;
  const phrase = new RegExp(`(${loosely(sought)})`, "iu");
  if (phrase.test(text)) return phrase;
  const words = [...new Set(wordsOf(sought))].filter((word) => word.length > 1).sort((a, b) => b.length - a.length);
  if (words.length === 0) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])(${words.map(loosely).join("|")})`, "iu");
}

/** What {@link fold} levelled, matched again in the text as written. */
function loosely(folded: string): string {
  return folded
    .replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")
    .replace(/(?:\\\.){3}/g, "(?:…|\\.\\.\\.)")
    .replace(/'/g, "['‘’ʼ]")
    .replace(/"/g, '["“”]')
    .replace(/-/g, "[-‐-―−]")
    .replace(/ /g, "\\s+");
}
