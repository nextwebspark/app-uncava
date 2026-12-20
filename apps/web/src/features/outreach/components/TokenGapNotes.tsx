import type { TokenGaps } from "../lib/sequenceTokens";
import { outreachWording } from "../wording";

/** A person's gaps as a chip in a list. Marked, never a hold: a run is many people at once (decision 8). */
export function TokenGapChip({ gaps }: { gaps: TokenGaps }) {
  if (gaps.blanks.length > 0) {
    return (
      <span className="flex-none rounded-full bg-u-offlimits-tint px-1.5 py-px font-mono text-eyebrow text-u-offlimits">
        {outreachWording.text("tokenGapNotes.blanksCountBlank", { blanksCount: gaps.blanks.length })}
      </span>
    );
  }
  if (gaps.fallbacks.length > 0) {
    return (
      <span className="flex-none rounded-full bg-u-raised px-1.5 py-px font-mono text-eyebrow text-u-text3">
        {outreachWording.text("tokenGapNotes.fallback")}
      </span>
    );
  }
  return null;
}

/** What goes out blank for this person and where a fallback stands in, said under their email. */
export function TokenGapLine({ gaps, firstName }: { gaps: TokenGaps; firstName: string }) {
  if (gaps.blanks.length === 0 && gaps.fallbacks.length === 0) return null;
  const listed = (names: string[]) => names.map((name) => `{{${name}}}`).join(", ");
  return (
    <p className="mt-3 border-t border-u-border pt-2.5 font-mono text-meta text-u-text3">
      {gaps.blanks.length > 0 && (
        <span className="text-u-offlimits">
          {outreachWording.text("tokenGapNotes.nothingOnFileGoesBlank", {
            firstName,
            listed: listed(gaps.blanks),
            count: gaps.blanks.length,
          })}{" "}
        </span>
      )}
      {gaps.fallbacks.length > 0 &&
        outreachWording.text("tokenGapNotes.theFallbackStandsInFor", {
          alone: gaps.blanks.length > 0 ? "no" : "yes",
          firstName,
          listed: listed(gaps.fallbacks),
        })}
    </p>
  );
}
