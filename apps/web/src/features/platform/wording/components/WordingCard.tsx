import type { WordingEntry } from "../api/types";
import { statusOf } from "../lib/wordingLabels";
import { WordingPill } from "./WordingPill";
import { WordingText } from "./WordingText";

/** A text below `md`: the words first, then where they are read. */
export function WordingCard({ entry, query, onOpen }: { entry: WordingEntry; query: string; onOpen: (entry: WordingEntry) => void }) {
  const status = statusOf(entry);
  return (
    <button
      type="button"
      aria-label={`Edit ${entry.page}, ${entry.area}`}
      onClick={() => onOpen(entry)}
      className="block w-full rounded-lg border border-u-border-strong bg-u-surface p-3.5 text-left"
    >
      <span className="block text-body text-u-text">
        <WordingText text={entry.servedText} query={query} />
      </span>
      <span className="mt-2 flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-xs text-u-text3">
          {entry.page} › {entry.area}
        </span>
        <WordingPill tone={status.tone}>{status.label}</WordingPill>
      </span>
    </button>
  );
}
