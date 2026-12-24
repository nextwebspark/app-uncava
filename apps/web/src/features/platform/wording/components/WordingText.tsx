import { cn } from "../../../../lib/cn";
import type { WordingEntry } from "../api/types";
import { draftTextOf } from "../lib/wordingLabels";
import { highlightParts } from "../lib/wordingSearch";

/** A text as the grid draws it: what the search found marked, and the words in braces drawn as filled in for each reader. */
export function WordingText({ text, query }: { text: string; query: string }) {
  return text.split(/(\{[A-Za-z][A-Za-z0-9]*\})/).map((part, index) =>
    /^\{/.test(part) ? (
      <span key={index} className="font-u-num text-xs text-u-accent">
        {part}
      </span>
    ) : (
      <span key={index}>
        <Found text={part} query={query} within={text} />
      </span>
    ),
  );
}

export function Found({ text, query, within }: { text: string; query: string; within?: string }) {
  return highlightParts(text, query, within).map((part, index) =>
    part.found ? (
      <mark key={index} className="rounded-sm bg-u-accent-tint text-inherit underline decoration-u-accent underline-offset-2">
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}

/** The grid's text cell: two lines of it, or one with the draft or the shipped text it stands for beneath. */
export function WordingTextCell({ entry, query }: { entry: WordingEntry; query: string }) {
  const draft = draftTextOf(entry);
  const beneath =
    draft !== null ? { label: "Draft", text: draft } : entry.liveText !== null ? { label: "Shipped", text: entry.shippedText } : null;
  return (
    <span className="block min-w-0" title={beneath ? `${entry.servedText}\n${beneath.label}: ${beneath.text}` : entry.servedText}>
      <span className={cn("text-body leading-snug text-u-text", beneath ? "block truncate" : "line-clamp-2")}>
        <WordingText text={entry.servedText} query={query} />
      </span>
      {beneath && (
        <span className={cn("block truncate text-note", draft !== null ? "text-u-signal" : "text-u-text3")}>
          {beneath.label}: <Found text={beneath.text} query={query} />
        </span>
      )}
    </span>
  );
}
