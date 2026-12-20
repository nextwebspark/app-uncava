import { Button } from "../../../components/ui";
import { useRadioGroupKeys } from "../../../components/ui/useRadioGroupKeys";
import { cn } from "../../../lib/cn";
import type { TemplateChoice } from "../api/types";
import { TemplatePill } from "./TemplatePills";
import { confidentialReportsWording } from "../wording";

/** A place the template offers two layouts for, joined by "or": each report keeps the one picked here. */
export function TemplateChoiceBlock({
  choice,
  pending,
  onKeep,
}: {
  choice: TemplateChoice;
  pending: boolean;
  onKeep: (option: number) => void;
}) {
  const options = choice.options.map((_, index) => String(index));
  const keys = useRadioGroupKeys(options, String(choice.keep), (option) => onKeep(Number(option)));

  return (
    <div
      className={cn(
        "rounded-u-control border px-3 py-3",
        choice.flagged ? "border-u-inferred/45 bg-u-inferred-tint" : "border-u-border bg-u-surface",
      )}
    >
      <p className="text-note text-u-text2">
        {confidentialReportsWording.text("templateChoiceBlock.offersLayouts", { count: choice.options.length })}
      </p>
      <div role="radiogroup" aria-label={confidentialReportsWording.text("templateChoiceBlock.keepWhichLayout")} className="mt-2 flex flex-wrap gap-2" {...keys}>
        {choice.options.map((title, index) => {
          const kept = index === choice.keep;
          return (
            <button
              key={index}
              type="button"
              role="radio"
              aria-checked={kept}
              tabIndex={kept ? 0 : -1}
              onClick={() => {
                if (index !== choice.keep) onKeep(index);
              }}
              className={cn(
                "flex min-w-0 flex-[1_1_220px] items-center gap-2 rounded-u-control border px-3 py-2.5 text-start text-body text-u-text",
                kept ? "border-u-accent bg-u-accent-tint" : "border-u-border bg-u-raised",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-3 flex-none rounded-full bg-u-raised",
                  kept ? "border-4 border-u-accent" : "border border-u-border-strong",
                )}
              />
              {confidentialReportsWording.text("templateChoiceBlock.keepTitle", { title })}
            </button>
          );
        })}
      </div>
      {choice.flagged && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <TemplatePill tone="inferred">
            {confidentialReportsWording.text("common.aiUnsureConfirm")}
          </TemplatePill>
          <span className="min-w-0 flex-1 text-note text-u-text2">
            {confidentialReportsWording.text("templateChoiceBlock.theReadingKeptTheOther", {
              options: choice.options[choice.keep],
            })}
          </span>
          <Button size="xs" variant="secondary" disabled={pending} onClick={() => onKeep(choice.keep)}>
            {confidentialReportsWording.text("templateChoiceBlock.confirm")}
          </Button>
        </div>
      )}
      {choice.confirmed && !choice.flagged && (
        <div className="mt-2 text-note font-medium text-u-direct">
          {confidentialReportsWording.text("common.confirmed")}
        </div>
      )}
    </div>
  );
}
