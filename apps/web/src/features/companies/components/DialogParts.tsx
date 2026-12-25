import type { ReactNode } from "react";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { Button } from "../../../components/ui";
import { Chip } from "../../../components/ui/Chip";
import { useRadioGroupKeys } from "../../../components/ui/useRadioGroupKeys";

/** A label over a control that is not one input, so it names the group rather than wrapping it. */
export function LabelledGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <span className="type-micro-label mb-1.5 block font-mono text-u-text3">{label}</span>
      {children}
    </div>
  );
}

/** One choice of a few short ones, as the design's pills. */
export function ChoiceChips<TValue extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: TValue; label: string }[];
  value: TValue;
  onChange: (value: TValue) => void;
}) {
  const keys = useRadioGroupKeys(
    options.map((option) => option.value),
    value,
    onChange,
  );
  return (
    <LabelledGroup label={label}>
      <div ref={keys.ref} role="radiogroup" aria-label={label} onKeyDown={keys.onKeyDown} className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <Chip
            key={option.value}
            role="radio"
            aria-checked={value === option.value}
            tabIndex={value === option.value ? 0 : -1}
            selected={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Chip>
        ))}
      </div>
    </LabelledGroup>
  );
}

export function DialogNote({ icon = "info", children }: { icon?: keyof typeof ICONS; children: ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-u-control bg-u-raised px-3.5 py-2.5 text-note text-u-text2">
      <Icon d={ICONS[icon]} size={14} className="mt-0.5 flex-none text-u-text3" />
      <span>{children}</span>
    </div>
  );
}

/** Cancel and the action, with what is still missing beside them while the action waits for it. */
export function DialogActions({
  action,
  saving,
  missing = null,
  lead,
  onCancel,
}: {
  action: string;
  saving: boolean;
  missing?: string | null;
  /** Drawn at the start of the foot, such as Archive company. */
  lead?: ReactNode;
  onCancel: () => void;
}) {
  return (
    <div className="flex w-full flex-wrap items-center justify-end gap-2">
      <span className="me-auto text-note text-u-text3">{missing ?? lead}</span>
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" loading={saving} disabled={missing !== null}>
        {action}
      </Button>
    </div>
  );
}

export const FIELD_PAIR = "grid grid-cols-1 gap-x-3 sm:grid-cols-2";
