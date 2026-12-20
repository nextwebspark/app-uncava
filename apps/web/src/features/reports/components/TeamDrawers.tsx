import { Avatar } from "../../../components/ui/Avatar";
import { cn } from "../../../lib/cn";
import { formatRelativeTime } from "../../../lib/format";
import { usePipelineCatalog } from "../../workspace/lib/usePipelineCatalog";
import type { CompanyCoverage, Researcher, SourcedExecutive, SourcingQuality, StatusCount } from "../api/types";
import { percent } from "../lib/figures";
import { roleLabel, sinceLabel } from "../lib/teamLabels";
import { STATUS_TONES, stageTone } from "../lib/statusTone";
import { DrawerKpi, DrawerKpis, DrawerSection, ReportDrawer, StatusPill } from "./ReportDrawer";
import { reportsWording } from "../wording";
import { formatNumber, ONE_DECIMAL } from "../../../lib/language/format";

const SPARK_WIDTH = 340;
const SPARK_HEIGHT = 46;
const MAX_SPARK_DAYS = 90;
const MAX_ACTIVITY = 5;

/** One researcher over the range: where their executives stand, how complete, and when they worked. */
export function ResearcherDrawer({
  researcher,
  onClose,
}: {
  researcher: Researcher | null;
  onClose: () => void;
}) {
  if (!researcher) return null;
  const spark = researcher.daily.slice(-MAX_SPARK_DAYS);
  const activeDays = spark.filter((count) => count > 0).length;

  return (
    <ReportDrawer
      open
      onClose={onClose}
      eyebrow={reportsWording.text("common.researcherPerformance")}
      title={researcher.name}
      subtitle={`${roleLabel(researcher.role)} · ${sinceLabel(researcher.lastAddedAt)}`}
    >
      <DrawerSection>
        <DrawerKpis columns={2}>
          <DrawerKpi value={researcher.executives} label={reportsWording.text("teamDrawers.executives")} />
          <DrawerKpi value={researcher.companies} label={reportsWording.text("teamDrawers.companies")} />
          <DrawerKpi value={`${researcher.sharePct}%`} label={reportsWording.text("teamDrawers.share")} />
          <DrawerKpi value={formatNumber(researcher.perDay, ONE_DECIMAL)} label={reportsWording.text("teamDrawers.perDay")} />
        </DrawerKpis>
      </DrawerSection>
      {researcher.executives === 0 ? (
        <DrawerSection>
          <p className="text-xs leading-[1.6] text-u-text3">
            {reportsWording.text("teamDrawers.nothingFiledInThisRange")}
          </p>
        </DrawerSection>
      ) : (
        <>
          <StatusMix label={reportsWording.text("teamDrawers.whereTheirExecutivesStand")} mix={researcher.statusMix} total={researcher.executives} />
          {researcher.quality && <QualityBars quality={researcher.quality} />}
          <DrawerSection>
            <div className="mb-2 flex justify-between">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.08em] text-u-text3">
                {reportsWording.text("teamDrawers.sparkCountDayActivity", { sparkCount: spark.length })}
              </h3>
              <span className="text-[11.5px] font-semibold text-u-direct">
                {reportsWording.text("teamDrawers.activeActiveDaysOfSparkCountDays", {
                  activeDays,
                  sparkCount: spark.length,
                })}
              </span>
            </div>
            <Sparkline counts={spark} label={reportsWording.text("teamDrawers.executivesFiledPerDayOver", { sparkCount: spark.length })} />
          </DrawerSection>
          <DrawerSection label={reportsWording.text("teamDrawers.recentlyAddedExecutives")}>
            {researcher.recent.map((executive) => (
              <PersonRow
                key={executive.id}
                executive={executive}
                detail={[executive.companyName, executive.seniority].filter(Boolean).join(" · ")}
              />
            ))}
          </DrawerSection>
        </>
      )}
    </ReportDrawer>
  );
}

/** One covered company: who mapped whom there, how complete those people are, and the recent filings. */
export function CoverageCompanyDrawer({ company, onClose }: { company: CompanyCoverage | null; onClose: () => void }) {
  if (!company) return null;
  const subtitle = [
    company.industry,
    company.city ?? company.country,
    company.employees ? `~${formatEmployees(company.employees)} emps` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <ReportDrawer open onClose={onClose} eyebrow={reportsWording.text("teamDrawers.companyCoverage")} title={company.name} subtitle={subtitle || "—"}>
      <DrawerSection>
        <DrawerKpis columns={2}>
          <DrawerKpi value={company.executives} label={reportsWording.text("teamDrawers.mapped")} />
          <DrawerKpi value={company.contributors} label={reportsWording.text("teamDrawers.researchers")} />
          <DrawerKpi value={company.stage === "shortlisted" ? reportsWording.text("teamDrawers.stageShortlist") : reportsWording.text("teamDrawers.stageUniverse")} label={reportsWording.text("teamDrawers.stage")} />
          <DrawerKpi value={company.lastAddedAt ? formatRelativeTime(company.lastAddedAt) : "—"} label={reportsWording.text("teamDrawers.lastAdded")} />
        </DrawerKpis>
      </DrawerSection>
      <StatusMix label={reportsWording.text("teamDrawers.whereTheyStandExecutivesMapped", { executives: company.executives })} mix={company.statusMix} total={company.executives} />
      <DrawerSection label={reportsWording.text("teamDrawers.mappedExecutives")}>
        {company.mappedExecutives.map((executive) => (
          <PersonRow
            key={executive.id}
            executive={executive}
            detail={[executive.title, executive.addedByName ? reportsWording.text("teamDrawers.addedBy", { name: executive.addedByName }) : null].filter(Boolean).join(" · ")}
          />
        ))}
      </DrawerSection>
      <QualityBars quality={company.quality} />
      <DrawerSection label={reportsWording.text("teamDrawers.recentSourcingActivity")}>
        <ol className="flex flex-col gap-3">
          {company.mappedExecutives.slice(0, MAX_ACTIVITY).map((executive) => (
            <li key={executive.id} className="flex gap-2.5">
              <span aria-hidden className="mt-[5px] size-2 flex-none rounded-full bg-u-direct" />
              <span className="text-xs leading-[1.5] text-u-text2">
                {reportsWording.rich("teamDrawers.bAddedByNameBAddedName", { addedByName: executive.addedByName ?? reportsWording.text("teamDrawers.someone"), name: executive.name, relativeTime: formatRelativeTime(executive.addedAt) }, {
                  b: (chunks) => <b className="font-semibold text-u-text">{chunks}</b>,
                  span: (chunks) => <span className="block text-[10.5px] text-u-text3">{chunks}</span>,
                })}
              </span>
            </li>
          ))}
        </ol>
      </DrawerSection>
    </ReportDrawer>
  );
}

/** The mix arrives by stage, in stage order: `status` is the stage's key. */
function StatusMix({ label, mix, total }: { label: string; mix: StatusCount[]; total: number }) {
  const { catalog } = usePipelineCatalog();
  const labelOf = (row: StatusCount) =>
    row.label ?? catalog.stages.find((stage) => stage.key === row.status)?.label ?? row.status;
  return (
    <DrawerSection label={label}>
      <div className="flex flex-col gap-[9px]">
        {mix.map((row) => (
          <div key={row.status}>
            <div className="mb-1 flex justify-between text-xs text-u-text2">
              <span>{labelOf(row)}</span>
              <span className="font-u-num font-bold text-u-text">
                {row.count} <span className="font-normal text-u-text3">({percent(row.count, total)}%)</span>
              </span>
            </div>
            <div className="h-[9px] w-full overflow-hidden rounded-[4px] bg-u-sunken">
              <div
                className={cn("h-full rounded-[4px]", STATUS_TONES[stageTone(row.status, catalog)].swatch)}
                style={{ width: `${percent(row.count, total)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </DrawerSection>
  );
}

function QualityBars({ quality }: { quality: SourcingQuality }) {
  const rows = [
    { label: reportsWording.text("teamDrawers.contactCaptured"), pct: quality.contactPct },
    { label: reportsWording.text("teamDrawers.verifiedContact"), pct: quality.verifiedPct },
    { label: reportsWording.text("teamDrawers.compCaptured"), pct: quality.compPct },
  ];
  return (
    <DrawerSection label={reportsWording.text("teamDrawers.sourcingDataQuality")}>
      <div className="flex flex-col gap-[11px]">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="mb-1 flex justify-between text-xs text-u-text2">
              <span>{row.label}</span>
              <span className="font-u-num font-bold text-u-text">{row.pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-[3px] bg-u-sunken">
              <div className="h-full rounded-[3px] bg-u-direct" style={{ width: `${row.pct}%` }} />
            </div>
          </div>
        ))}
      </div>
    </DrawerSection>
  );
}

function Sparkline({ counts, label }: { counts: number[]; label: string }) {
  const most = Math.max(...counts, 1);
  const step = counts.length > 1 ? SPARK_WIDTH / (counts.length - 1) : 0;
  const points = counts
    .map((count, day) => `${(day * step).toFixed(1)},${(SPARK_HEIGHT - 3 - (count / most) * (SPARK_HEIGHT - 6)).toFixed(1)}`)
    .join(" ");
  return (
    <div className="rounded-[9px] bg-u-sunken px-3 py-2.5">
      <svg width="100%" height={SPARK_HEIGHT} viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={label}>
        <polyline
          points={counts.length > 1 ? points : `0,${SPARK_HEIGHT - 3} ${SPARK_WIDTH},${SPARK_HEIGHT - 3}`}
          fill="none"
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          className="stroke-u-direct"
        />
      </svg>
    </div>
  );
}

function PersonRow({ executive, detail }: { executive: SourcedExecutive; detail: string }) {
  return (
    <div className="flex items-center gap-[11px] border-t border-u-border px-1 py-2.5">
      <Avatar id={executive.id} name={executive.name} size="md" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-u-text">{executive.name}</span>
        {detail && <span className="mt-0.5 block truncate text-[11.5px] text-u-text3">{detail}</span>}
      </span>
      <StatusPill status={executive} />
    </div>
  );
}

function formatEmployees(count: number): string {
  return count >= 1000 ? `${Math.round(count / 1000)}k` : String(count);
}
