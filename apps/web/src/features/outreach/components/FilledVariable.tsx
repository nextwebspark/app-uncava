import type { RenderedPart } from "../lib/sequenceTokens";
import { outreachWording } from "../wording";

/**
 * One rendered part as a reader sees it: a variable with nothing on file red where it falls, a fallback standing in
 * underlined, anything else its words. The opener, the link and the signature are the caller's to draw.
 */
export function FilledVariable({ part, forWhom }: { part: RenderedPart; forWhom?: string | null }) {
  if (part.isBlank) {
    return (
      <span
        title={outreachWording.text("filledVariable.nothingOnFileForForWhom", {
          forWhom: forWhom ?? outreachWording.text("filledVariable.thisExecutive"),
        })}
        className="font-mono text-u-offlimits"
      >
        {`{{${part.token}}}`}
      </span>
    );
  }
  if (part.isFallback) {
    return (
      <span
        title={outreachWording.text("filledVariable.fallbackStandsIn", { named: forWhom ? "yes" : "no", name: forWhom ?? "", token: `{{${part.token}}}` })}
        className="underline decoration-dotted underline-offset-2"
      >
        {part.text}
      </span>
    );
  }
  return <>{part.text}</>;
}
