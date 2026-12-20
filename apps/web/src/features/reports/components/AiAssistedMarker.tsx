import { useId } from "react";
import { reportsWording } from "../wording";


/**
 * The report footer's AI-assisted line (#1469). The mockup explains it on hover; keyboard and screen-reader users
 * reach the same sentence by focus and as the marker's description.
 */
export function AiAssistedMarker() {
  const descriptionId = useId();
  const explained = reportsWording.text("aiAssistedMarker.explained");
  return (
    <>
      <span
        tabIndex={0}
        title={explained}
        aria-describedby={descriptionId}
        className="cursor-help rounded-sm underline decoration-dotted underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-u-accent"
      >
        {reportsWording.text("aiAssistedMarker.aiAssisted")}
      </span>
      <span id={descriptionId} className="sr-only">
        {explained}
      </span>
    </>
  );
}
