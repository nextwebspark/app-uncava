import { Avatar } from "../../../components/ui";
import { cn } from "../../../lib/cn";
import { initials } from "../../../lib/format";
import type { Colleague, CompanyRelationship, CompanyRow, OffLimits } from "../api/types";
import { offLimitsLabel, RELATIONSHIPS } from "../lib/companyLabels";

const CHIP = "inline-flex w-fit items-center whitespace-nowrap rounded-u-control px-2 py-0.5 text-meta font-medium";

export function RelationshipChip({ relationship }: { relationship: CompanyRelationship }) {
  const { label, className } = RELATIONSHIPS[relationship];
  return <span className={cn(CHIP, className)}>{label}</span>;
}

export function OffLimitsChip({ offLimits }: { offLimits: OffLimits | null }) {
  if (!offLimits) return <span className="text-note text-u-text3">—</span>;
  return (
    <span
      title={offLimits.groupCompanyName ? `Through ${offLimits.groupCompanyName}, in the same group` : undefined}
      className={cn(CHIP, offLimits.endingSoon ? "bg-u-signal-tint text-u-signal" : "bg-u-raised text-u-text2")}
    >
      {offLimitsLabel(offLimits)}
    </span>
  );
}

export function OwnerCell({ owner }: { owner: Colleague | null }) {
  if (!owner) return <span className="text-note text-u-text3">Nobody</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar id={owner.userId} name={owner.name} src={owner.avatarUrl} size="sm" />
      <span className="truncate text-note text-u-text2">{owner.name}</span>
    </span>
  );
}

export function DecisionMakersCell({ company }: { company: CompanyRow }) {
  if (company.decisionMakerCount === 0) return <span className="text-note text-u-signal">None mapped</span>;
  return (
    <span className="flex items-center" title={company.decisionMakerNames.join(", ")}>
      {company.decisionMakerNames.map((name, index) => (
        <span
          key={`${name}-${index}`}
          className={cn(
            "grid size-6 place-items-center rounded-full bg-u-raised text-meta font-semibold text-u-text2 ring-2 ring-u-surface",
            index > 0 && "-ms-1.5",
          )}
        >
          {initials(name)}
        </span>
      ))}
      <span className="ms-2 font-mono text-note text-u-text2">{company.decisionMakerCount}</span>
    </span>
  );
}
