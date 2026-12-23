import type { ReactNode } from "react";
import { CheckBox } from "../../../components/ui/FilterCheckRow";
import { cn } from "../../../lib/cn";
import type { ApiKeyScope } from "../../settings/api/types";
import type { ConsentRow } from "../lib/consentRequest";
import { connectAppWording } from "../wording";

/**
 * One row per subject the app asked for, a Read box and, where the workspace lets AI apps make changes, a Change box.
 * A read the app did not ask for is not the person's to tick: it follows its change, which brings it.
 */
export function ScopeChoices({
  label,
  rows,
  requested,
  ticked,
  showChanges,
  onToggleRead,
  onToggleChange,
}: {
  label: string;
  rows: readonly ConsentRow[];
  requested: readonly ApiKeyScope[];
  ticked: readonly ApiKeyScope[];
  showChanges: boolean;
  onToggleRead: (row: ConsentRow) => void;
  onToggleChange: (row: ConsentRow) => void;
}) {
  return (
    <>
      <span className="type-micro-label mb-1.5 block font-mono text-u-text3">{label}</span>
      <div role="group" aria-label={label} className="rounded-lg border border-u-border bg-u-raised">
        <div className="type-summary-label flex items-center gap-2.5 border-b border-u-border px-3 py-1.5 font-mono text-u-text3">
          <span className="flex-1" />
          <span className="w-11 flex-none text-center">Read</span>
          {showChanges && <span className="w-13 flex-none text-center">Change</span>}
        </div>
        {rows.map((row, index) => {
          const name = row.label.toLowerCase();
          const changeOffered = showChanges && row.change !== null && requested.includes(row.change);
          const changeOn = changeOffered && row.change !== null && ticked.includes(row.change);
          const readAsked = requested.includes(row.read);
          const readOn = readAsked ? ticked.includes(row.read) : changeOn;
          return (
            <div
              key={row.read}
              className={cn("flex items-start gap-2.5 px-3 py-2.5", index > 0 && "border-t border-u-border")}
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-body font-medium text-u-text">{row.label}</span>
                  {row.personalData && <Pill className="bg-u-offlimits-tint text-u-offlimits">Personal data</Pill>}
                  {row.sendsInvites && changeOn && <Pill className="bg-u-signal-tint text-u-signal">Sends invites</Pill>}
                </span>
                <span className="mt-0.5 block font-mono text-meta text-u-text3">{connectAppWording.text(row.note)}</span>
                {changeOn && row.changeNote && (
                  <span className="mt-0.5 block font-mono text-meta text-u-accent">
                    {connectAppWording.text(row.changeNote)}
                  </span>
                )}
              </span>
              <BoxCell
                className="w-11"
                checked={readOn}
                disabled={!readAsked}
                ariaLabel={`Read ${name}`}
                onToggle={() => onToggleRead(row)}
              />
              {showChanges &&
                (changeOffered ? (
                  <BoxCell
                    className="w-13"
                    checked={changeOn}
                    ariaLabel={`Change ${name}`}
                    onToggle={() => onToggleChange(row)}
                  />
                ) : (
                  <span aria-hidden="true" className="w-13 flex-none pt-px text-center font-mono text-note text-u-text3">
                    —
                  </span>
                ))}
            </div>
          );
        })}
      </div>
    </>
  );
}

function BoxCell({
  className,
  checked,
  disabled = false,
  ariaLabel,
  onToggle,
}: {
  className: string;
  checked: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      aria-label={ariaLabel}
      onClick={disabled ? undefined : onToggle}
      className={cn("flex flex-none justify-center pt-0.5", className, disabled && "cursor-default opacity-60")}
    >
      <CheckBox checked={checked} />
    </button>
  );
}

function Pill({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={cn("type-summary-label rounded-full px-1.5 py-px font-mono font-semibold", className)}>
      {children}
    </span>
  );
}
