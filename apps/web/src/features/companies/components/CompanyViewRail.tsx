import { Icon, ICONS } from "../../../components/layout/Icon";
import { Chip } from "../../../components/ui/Chip";
import { cn } from "../../../lib/cn";
import { describeView, type CompanyView, type CompanyViewKey } from "../lib/companyViews";

interface CompanyViewChoice {
  views: readonly CompanyView[];
  counts: Readonly<Record<CompanyViewKey, number>>;
  active: CompanyViewKey;
  onChange: (view: CompanyViewKey) => void;
}

export function CompanyViewRail({ views, counts, active, onChange }: CompanyViewChoice) {
  const group = (heading: string, needsAttention: boolean) => (
    <div>
      <h2 className="type-micro-label px-2 pb-1.5 text-u-text3">{heading}</h2>
      <ul className="flex flex-col gap-0.5">
        {views
          .filter((view) => view.needsAttention === needsAttention)
          .map((view) => (
            <li key={view.key}>
              <button
                type="button"
                aria-current={view.key === active ? "true" : undefined}
                title={describeView(view.key)}
                onClick={() => onChange(view.key)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-u-control px-2 py-1.5 text-start text-body transition",
                  view.key === active ? "bg-u-raised text-u-text" : "text-u-text2 hover:bg-u-raised hover:text-u-text",
                )}
              >
                <Icon d={ICONS[view.icon]} size={14} className="flex-none text-u-text3" />
                <span className="min-w-0 flex-1 truncate">{view.label}</span>
                <span className="font-mono text-meta text-u-text3">{counts[view.key]}</span>
              </button>
            </li>
          ))}
      </ul>
    </div>
  );
  return (
    <nav
      aria-label="Company views"
      className="hidden w-[236px] flex-none flex-col gap-5 overflow-y-auto border-e border-u-border px-2.5 py-3.5 lg:flex"
    >
      {group("Views", false)}
      {group("Needs attention", true)}
    </nav>
  );
}

/** The rail as one row that scrolls, where there is no room for it beside the list. */
export function CompanyViewChips({ views, counts, active, onChange }: CompanyViewChoice) {
  return (
    <nav aria-label="Company views" className="flex flex-none gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
      {views.map((view) => (
        <Chip
          key={view.key}
          selected={view.key === active}
          aria-current={view.key === active ? "true" : undefined}
          onClick={() => onChange(view.key)}
          className="flex-none"
        >
          {view.shortLabel} {counts[view.key]}
        </Chip>
      ))}
    </nav>
  );
}
