import { useState } from "react";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import type { ReportProgress } from "../api/types";
import { CoverageChart } from "../components/CoverageChart";
import { KpiTile, KpiTileRow } from "../components/KpiTiles";
import { DailyMomentumChart, WeeklyMomentumChart } from "../components/MomentumChart";
import { Legend } from "../components/Legend";
import { ReportCard } from "../components/ReportCard";
import { ResearcherPerformanceCard } from "../components/ResearcherPerformanceCard";
import { Figure, ReportSection } from "../components/ReportSection";
import { formatShortDate, percent } from "../lib/figures";
import { type Projection, type ProjectionBasis, projectCoverage, type WeeklyPace, weeklyPace } from "../lib/projection";
import { reportsWording } from "../wording";
import { formatNumber, ONE_DECIMAL } from "../../../lib/language/format";

type MomentumView = "weeks" | "days";

const BASIS_OPTIONS = [
  { value: "recent" as const, get label() { return reportsWording.text("progressSection.last3Weeks"); } },
  { value: "full" as const, get label() { return reportsWording.text("progressSection.fullMandateAvg"); } },
];
const MOMENTUM_OPTIONS = [
  { value: "weeks" as const, get label() { return reportsWording.text("progressSection.weeks"); } },
  { value: "days" as const, get label() { return reportsWording.text("progressSection.days"); } },
];

/** Are we going to hit the deadline? Projected from actual recent pace, not the plan. */
export function ProgressSection({
  progress,
  projectId,
  showTeam,
}: {
  progress: ReportProgress;
  projectId: string;
  /** Staff only — the researcher breakdown ranks the firm's own people, which a client seat never reads. */
  showTeam: boolean;
}) {
  const [basis, setBasis] = useState<ProjectionBasis>("recent");
  const [momentum, setMomentum] = useState<MomentumView>("weeks");
  const projection = projectCoverage(progress, basis);
  const pace = weeklyPace(progress);
  const covered = projection.covered;
  const target = progress.targetDate ? formatShortDate(progress.targetDate) : null;
  const gap = progress.daysSinceLastExecutive;
  // The kickoff week has no pace yet, and a covered universe has nothing left to run forward to: either
  // way the chart draws the line alone rather than a projection on top of today's own marker.
  const firstWeek = projection.lastWeek === 0;
  const complete = projection.remaining === 0;
  const projectedDate = firstWeek || complete ? null : projection.projectedDate;
  const weeks = progress.weekly.length;

  return (
    <ReportSection
      question={reportsWording.text("progressSection.question")}
      lede={
        <>
          {reportsWording.rich("progressSection.coverageAgainstTheScopedUniverse", {}, {
            b: (chunks) => <b>{chunks}</b>,
          })}
        </>
      }
      findingLabel={complete ? reportsWording.text("progressSection.coverageComplete") : firstWeek ? reportsWording.text("progressSection.tooEarlyToProject") : reportsWording.text("progressSection.atTheCurrentPace")}
      finding={<ProgressFinding projection={projection} pace={pace} target={target} />}
    >
      <KpiTileRow>
        <KpiTile
          tone="lead"
          label={reportsWording.text("progressSection.companiesMapped")}
          value={covered}
          unit={`/${progress.targetCompanies}`}
          sub={reportsWording.text("progressSection.ofTheScopedUniverse", {
            percent: percent(covered, progress.targetCompanies),
          })}
        />
        <KpiTile label={reportsWording.text("progressSection.executivesIdentified")} value={pace.total} sub={reportsWording.text("progressSection.acrossWeeks", { weeks })} />
        <KpiTile
          tone="alarm"
          label={reportsWording.text("common.recentPace")}
          value={formatNumber(projection.pace, ONE_DECIMAL)}
          unit={reportsWording.text("kpiTiles.perWeek")}
          sub={projection.targetPace !== null ? reportsWording.text("progressSection.vsTargetPaceWkNeeded", {
            targetPace: formatNumber(projection.targetPace, ONE_DECIMAL),
          }) : reportsWording.text("progressSection.noTargetDateSet")}
        />
        <KpiTile
          tone="alarm"
          label={reportsWording.text("progressSection.sinceLastNewExecutive")}
          value={gap ?? "—"}
          unit={gap === null ? undefined : reportsWording.text("kpiTiles.days")}
          sub={gap === null ? reportsWording.text("common.noExecutiveMappedYet") : reportsWording.text("progressSection.gapSinceTheLastOne")}
        />
      </KpiTileRow>

      <ReportCard
        title={reportsWording.text("progressSection.coverageVsTarget")}
        caption={reportsWording.text("progressSection.coverageCaption", {
          start: formatShortDate(progress.kickoff),
          projected: projectedDate ? "yes" : "no",
          end: projectedDate ? formatShortDate(projectedDate) : "",
        })}
        action={
          firstWeek ? undefined : (
            <SegmentedControl variant="uncava" label={reportsWording.text("progressSection.projectionBasis")} options={BASIS_OPTIONS} value={basis} onChange={setBasis} />
          )
        }
        note={
          firstWeek ? (
            complete ? (
              <>{reportsWording.text("progressSection.everyCompanyAlreadyHasAnExecutive")}</>
            ) : (
              <>
                {reportsWording.rich("progressSection.theLineRunsFromKickoff", {}, {
                  b: (chunks) => <b>{chunks}</b>,
                })}
              </>
            )
          ) : (
            <CoverageNote basis={basis} projection={projection} complete={complete} />
          )
        }
      >
        <Legend
          className="mb-1 mt-2.5"
          items={[
            { label: reportsWording.text("progressSection.actual"), swatchClass: "bg-u-accent", shape: "line" },
            ...(projectedDate ? [{ label: reportsWording.text("progressSection.projected"), swatchClass: "bg-u-offlimits", shape: "dashed" as const }] : []),
            { label: reportsWording.text("progressSection.target"), swatchClass: "bg-u-border-strong", shape: "line" },
          ]}
        />
        <CoverageChart progress={progress} projection={projection} />
      </ReportCard>

      <ReportCard
        title={reportsWording.text("progressSection.recentMomentum")}
        caption={momentum === "weeks"
          ? reportsWording.text("progressSection.executivesIdentifiedPerWeekNot")
          : reportsWording.text("progressSection.executivesIdentifiedPerDayNot")}
        action={<SegmentedControl variant="uncava" label={reportsWording.text("progressSection.resolution")} options={MOMENTUM_OPTIONS} value={momentum} onChange={setMomentum} />}
        note={
          momentum === "weeks" ? (
            <>
              {reportsWording.rich("progressSection.aCumulativeChartWouldStill", {}, {
                b: (chunks) => <b>{chunks}</b>,
              })}
            </>
          ) : (
            <>
              {reportsWording.rich("progressSection.dailyCountsAreNoisyOn", {}, {
                b: (chunks) => <b>{chunks}</b>,
              })}
            </>
          )
        }
      >
        {momentum === "weeks" ? (
          <>
            <Legend
              className="mb-1 mt-2.5"
              items={[
                { label: reportsWording.text("progressSection.atOrAboveAverage"), swatchClass: "bg-u-direct", shape: "dot" },
                { label: reportsWording.text("progressSection.belowAverageRoundWk", { round: Math.round(pace.average) }), swatchClass: "bg-u-offlimits", shape: "dot" },
              ]}
            />
            <WeeklyMomentumChart progress={progress} average={pace.average} />
          </>
        ) : (
          <>
            <Legend
              className="mb-1 mt-2.5"
              items={[
                { label: reportsWording.text("progressSection.dailyCount"), swatchClass: "border border-u-border-strong bg-u-sunken", shape: "dot" },
                { label: reportsWording.text("progressSection.7DayRollingAverage"), swatchClass: "bg-u-accent", shape: "line" },
              ]}
            />
            <DailyMomentumChart progress={progress} />
          </>
        )}
      </ReportCard>

      {showTeam && <ResearcherPerformanceCard projectId={projectId} progress={progress} />}
    </ReportSection>
  );
}

/**
 * What the chart means, which is not always "here is a projection": a covered universe has nothing
 * ahead of it and a stalled mandate has no pace to run forward, both of which the note would
 * otherwise have described as a projection from 0.0/wk.
 */
function CoverageNote({ basis, projection, complete }: { basis: ProjectionBasis; projection: Projection; complete: boolean }) {
  if (complete) {
    return (
      <>
        {reportsWording.rich("progressSection.everyCompanyOfTheScoped", {}, {
          b: (chunks) => <b>{chunks}</b>,
        })}
      </>
    );
  }
  if (projection.projectedDate === null) {
    return (
      <>
        {reportsWording.rich("progressSection.nothingIsProjectedOnThis", {}, {
          b: (chunks) => <b>{chunks}</b>,
        })}
      </>
    );
  }
  return basis === "recent" ? (
    <>
      {reportsWording.rich("progressSection.projectedFromTheAveragePace", { pace: formatNumber(projection.pace, ONE_DECIMAL) }, {
        b: (chunks) => <b>{chunks}</b>,
      })}
    </>
  ) : (
    <>
      {reportsWording.rich("progressSection.projectedFromTheBFull", { pace: formatNumber(projection.pace, ONE_DECIMAL) }, {
        b: (chunks) => <b>{chunks}</b>,
      })}
    </>
  );
}

function ProgressFinding({
  projection,
  pace,
  target,
}: {
  projection: Projection;
  pace: WeeklyPace;
  target: string | null;
}) {
  // One closed week is both the first month and the last three: "from ~2/week to ~2/week" is not a
  // trend, so the sentence waits for a second week.
  const momentum =
    projection.lastWeek > 0 && pace.firstMonth > 0 ? (
      <>
        {reportsWording.rich(
          "progressSection.momentum",
          { first: Math.round(pace.firstMonth), recent: Math.round(pace.recent) },
          { f: (chunks) => <Figure>{chunks}</Figure> },
        )}{" "}
      </>
    ) : null;
  const ahead = {
    pace: formatNumber(projection.pace, ONE_DECIMAL),
    remaining: projection.remaining,
    date: projection.projectedDate ? formatShortDate(projection.projectedDate) : "",
  };

  if (projection.remaining === 0) {
    return (
      <>
        {momentum}
        {reportsWording.text("progressSection.findingComplete")}
      </>
    );
  }
  if (projection.lastWeek === 0) {
    return (
      <>
        {reportsWording.rich(
          "progressSection.findingFirstWeek",
          { covered: projection.covered, remaining: projection.remaining },
          { f: (chunks) => <Figure>{chunks}</Figure> },
        )}
      </>
    );
  }
  if (projection.projectedDate === null) {
    return (
      <>
        {momentum}
        {reportsWording.rich("progressSection.findingNoPace", { remaining: projection.remaining }, { f: (chunks) => <Figure>{chunks}</Figure> })}
      </>
    );
  }
  if (target === null || projection.daysLate === null) {
    return (
      <>
        {momentum}
        {reportsWording.rich("progressSection.findingNoTarget", ahead, { f: (chunks) => <Figure>{chunks}</Figure> })}
      </>
    );
  }
  if (projection.daysLate > 0) {
    return (
      <>
        {momentum}
        {reportsWording.rich(
          "progressSection.findingLate",
          {
            ...ahead,
            needed: projection.targetPace !== null ? "yes" : "no",
            targetPace: projection.targetPace !== null ? formatNumber(projection.targetPace, ONE_DECIMAL) : "",
            daysLate: projection.daysLate,
            target,
          },
          { f: (chunks) => <Figure>{chunks}</Figure> },
        )}
      </>
    );
  }
  return (
    <>
      {momentum}
      {reportsWording.rich("progressSection.findingInside", { ...ahead, target }, { f: (chunks) => <Figure>{chunks}</Figure> })}
    </>
  );
}
