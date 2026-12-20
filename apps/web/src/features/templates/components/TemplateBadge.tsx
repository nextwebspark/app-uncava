import { cn } from "../../../lib/cn";
import type { TemplateOrigin, TemplateOverview, TemplateScope } from "../api/types";
import { templatesWording } from "../wording";

const PILL = "inline-flex rounded-full border border-u-border px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.05em]";

const ORIGIN_BADGES: Record<TemplateOrigin, { label: string; className: string }> = {
  LIBRARY: {
    get label() { return templatesWording.text("templateBadge.library"); },
    className: "bg-u-surface text-u-text2",
  },
  CUSTOMISED: {
    get label() { return templatesWording.text("templateBadge.customised"); },
    className: "bg-u-accent-tint text-u-accent",
  },
  OWN: {
    get label() { return templatesWording.text("templateBadge.yourOwn"); },
    className: "bg-u-accent-tint text-u-accent",
  },
  HIDDEN: {
    get label() { return templatesWording.text("templateBadge.hidden"); },
    className: "bg-u-surface text-u-text3",
  },
};

/** Where a template comes from (a firm's list) or whether it is live (the library). */
export function TemplateBadge({ scope, template }: { scope: TemplateScope; template: TemplateOverview }) {
  const { label, className } = badgeOf(scope, template);
  return <span className={cn(PILL, className)}>{label}</span>;
}

export function LibraryUpdatedPill() {
  return (
    <span
      title={templatesWording.text("templateBadge.theLibraryVersionChangedAfter")}
      className={cn(PILL, "items-center gap-1.5 border-transparent bg-u-accent-tint text-u-accent")}
    >
      <span className="size-1.5 rounded-full bg-u-accent-solid" />
      {templatesWording.text("templateBadge.libraryUpdated")}
    </span>
  );
}

function badgeOf(scope: TemplateScope, template: TemplateOverview) {
  if (scope === "workspace") return ORIGIN_BADGES[template.origin ?? "LIBRARY"];
  if (template.fallback) return { label: templatesWording.text("templateBadge.fallback"), className: "bg-u-accent-tint text-u-accent" };
  return template.active
    ? { label: templatesWording.text("templateBadge.active"), className: "bg-u-direct-tint text-u-direct" }
    : { label: templatesWording.text("templateBadge.archived"), className: "bg-u-surface text-u-text3" };
}
