import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { CandidateDrawerById } from "../../candidates/components/CandidateDrawerById";
import type { Project } from "../../projects/api/types";
import * as reportApi from "../api/reportApi";
import type { ReportRemuneration } from "../api/types";
import { ChartEmpty } from "../components/ChartEmpty";
import { CompensationStrip } from "../components/CompensationStrip";
import { KpiTile, KpiTileRow } from "../components/KpiTiles";
import { Legend } from "../components/Legend";
import { LockedBenchmarkCard } from "../components/LockedBenchmarkCard";
import { ReportCard } from "../components/ReportCard";
import { Figure, ReportSection } from "../components/ReportSection";
import { ReportSelect } from "../components/ReportSelect";
import {
  ALL_COUNTRIES,
  type CompensationMeasure,
  compensationStats,
  countriesOf,
  localNationalGap,
} from "../lib/compensationStats";
import { formatCompactMoney, ordinal, percent } from "../lib/figures";
import { STATUS_TONES } from "../lib/statusTone";
import { reportsWording } from "../wording";

const MEASURE_OPTIONS = [
  { value: "package" as const, get label() { return reportsWording.text("remunerationSection.totalPackage"); } },
  { value: "fixed" as const, get label() { return reportsWording.text("remunerationSection.totalFixed"); } },
];

const statusLegend = () =>
  Object.values(STATUS_TONES).map((tone) => ({
    label: tone.label,
    swatchClass: tone.swatch,
    shape: "dot" as const,
  }));

/** Are we underpaying, against what the market has actually disclosed rather than an estimate? */
export function RemunerationSection({ project, remuneration }: { project: Project; remuneration: ReportRemuneration }) {
  const [measure, setMeasure] = useState<CompensationMeasure>("package");
  const [country, setCountry] = useState(ALL_COUNTRIES);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const closeCandidate = useCallback(() => setSelectedCandidateId(null), []);
  const queryClient = useQueryClient();
  const stats = compensationStats(remuneration, { measure, country });
  const gap = localNationalGap(remuneration);
  // Staff only: the server sends a client seat no comparison, and the card is not drawn.
  const pay = remuneration.localNationalPay;
  const currency = remuneration.currency;
  const money = (amount: number) => formatCompactMoney(currency, amount);
  const scope = { scoped: country !== ALL_COUNTRIES ? "yes" : "no", country };
  const total = stats.disclosures.length;
  const hasBand = stats.band !== null;

  return (
    <ReportSection
      question={reportsWording.text("remunerationSection.question")}
      findingLabel={reportsWording.text("common.atTheseSettings")}
      finding={
        stats.band === null ? (
          <>
            {reportsWording.rich("remunerationSection.findingNoBand", { count: remuneration.disclosures.length }, { f: (chunks) => <Figure>{chunks}</Figure> })}
          </>
        ) : stats.isReliable && stats.ceilingPercentile !== null ? (
          <>
            {reportsWording.rich(
              "remunerationSection.findingCeiling",
              {
                ceiling: money(stats.band.high),
                measure,
                percentile: ordinal(stats.ceilingPercentile),
                total,
                ...scope,
                above: stats.aboveBand,
                saidNo: stats.notInterested,
                saidNoAbove: stats.notInterestedAboveBand,
              },
              { f: (chunks) => <Figure>{chunks}</Figure> },
            )}
          </>
        ) : (
          <>
            {reportsWording.rich("remunerationSection.findingTooFew", { total, ...scope }, { f: (chunks) => <Figure>{chunks}</Figure> })}
          </>
        )
      }
      lede={
        <>
          {reportsWording.rich("remunerationSection.everyPointBelowIsA", {}, {
            b: (chunks) => <b>{chunks}</b>,
          })}
        </>
      }
    >
      <KpiTileRow>
        <KpiTile
          tone="lead"
          label={reportsWording.text("remunerationSection.disclosedPackages")}
          value={total}
          sub={country !== ALL_COUNTRIES ? reportsWording.text("remunerationSection.inCountry", { country }) : reportsWording.text("remunerationSection.inCurrency", {
            currency,
            otherCurrency: remuneration.otherCurrency,
          })}
        />
        <KpiTile label={reportsWording.text("remunerationSection.medianDisclosed")} value={total ? money(stats.median) : "—"} sub={reportsWording.text("common.measurePerYear", { measure })} />
        <KpiTile
          tone="alarm"
          label={reportsWording.text("remunerationSection.percentileOfOurCeiling")}
          value={stats.ceilingPercentile === null ? "—" : ordinal(stats.ceilingPercentile)}
          sub={
            !hasBand
              ? reportsWording.text("remunerationSection.noBandInTheBrief")
              : stats.ceilingPercentile === null
                ? reportsWording.text("remunerationSection.nTooSmallToCompute")
                : stats.ceilingPercentile < 50
                  ? reportsWording.text("remunerationSection.mostOfTheMarketPays")
                  : reportsWording.text("remunerationSection.competitiveAgainstThisPool")
          }
        />
        <KpiTile
          tone="alarm"
          label={reportsWording.text("remunerationSection.pricedAboveOurBand")}
          value={hasBand ? stats.aboveBand : "—"}
          unit={hasBand ? `/${total}` : undefined}
          sub={hasBand ? reportsWording.text("remunerationSection.ofDisclosedPackages", {
            percent: percent(stats.aboveBand, total),
          }) : reportsWording.text("remunerationSection.noBandInTheBrief")}
        />
      </KpiTileRow>

      <ReportCard
        title={reportsWording.text("common.disclosedCompensation")}
        caption={reportsWording.text("remunerationSection.nTotalNamedExecutivesScope", { total, ...scope })}
        action={
          <>
            <SegmentedControl variant="uncava" label={reportsWording.text("remunerationSection.compensationMeasure")} options={MEASURE_OPTIONS} value={measure} onChange={setMeasure} />
            <ReportSelect aria-label={reportsWording.text("remunerationSection.country")} value={country} onChange={(e) => setCountry(e.target.value)}>
              {countriesOf(remuneration).map((c) => (
                <option key={c} value={c}>
                  {c === ALL_COUNTRIES ? reportsWording.text("remunerationSection.allCountries") : c}
                </option>
              ))}
            </ReportSelect>
          </>
        }
        note={
          total === 0
            ? reportsWording.text("remunerationSection.tryAllCountriesForA")
            : !hasBand
              ? reportsWording.text("remunerationSection.stateTheCompensationBandIn")
              : stats.notInterested > 0
                ? reportsWording.text("remunerationSection.ofWhoSaidNoWere", {
                  notInterestedAboveBand: stats.notInterestedAboveBand,
                  notInterested: stats.notInterested,
                  ...scope,
                })
                : reportsWording.text("remunerationSection.nobodyInThisSliceHas", scope)
        }
      >
        <Legend
          className="mb-1 mt-3"
          items={[...statusLegend(), { label: reportsWording.text("remunerationSection.median"), swatchClass: "bg-u-offlimits", shape: "dashed" }]}
        />
        {total > 0 ? (
          <CompensationStrip stats={stats} currency={currency} onSelect={(disclosure) => setSelectedCandidateId(disclosure.id)} />
        ) : (
          <ChartEmpty>{reportsWording.text("remunerationSection.noDisclosedPackagesInThis")}</ChartEmpty>
        )}
      </ReportCard>

      {pay && (
        <ReportCard
          title={reportsWording.text("remunerationSection.payByLocalNationalStatus")}
          caption={reportsWording.text("remunerationSection.payCaption", {
            disclosuresCount: remuneration.disclosures.length,
          })}
          note={
            gap ? (
              <>
                {gap.higherSide === "notLocal" ? (
                  <>
                    {reportsWording.rich("remunerationSection.inThisPoolBExecutives", { gapPct: gap.gapPct }, {
                      b: (chunks) => <b>{chunks}</b>,
                    })}
                  </>
                ) : (
                  <>
                    {reportsWording.rich("remunerationSection.bGccNationalsCommandA", { gapPct: gap.gapPct }, {
                      b: (chunks) => <b>{chunks}</b>,
                    })}
                  </>
                )}{" "}
                {reportsWording.text("remunerationSection.countedOnlyWhereConfirmed", { reliableFrom: pay.reliableFrom })}
              </>
            ) : (
              reportsWording.text("remunerationSection.tooFewDisclosuresPerLocal")
            )
          }
        >
          {gap && (
            <KpiTileRow columns={2}>
              <KpiTile
                tone="lead"
                label={reportsWording.text("remunerationSection.gccNationalsMedian")}
                value={money(gap.gccMedian)}
                sub={reportsWording.text("remunerationSection.nGccCountDisclosures", { gccCount: gap.gccCount })}
              />
              <KpiTile
                label={reportsWording.text("remunerationSection.notLocalNationalsMedian")}
                value={money(gap.notLocalMedian)}
                sub={reportsWording.text("remunerationSection.nNotLocalCountDisclosures", {
                  notLocalCount: gap.notLocalCount,
                })}
              />
            </KpiTileRow>
          )}
        </ReportCard>
      )}

      <LockedBenchmarkCard>
        {reportsWording.rich("remunerationSection.bCrossMandateCompensationBenchmark", {}, {
          b: (chunks) => <b>{chunks}</b>,
          em: (chunks) => <i>{chunks}</i>,
        })}
      </LockedBenchmarkCard>

      <CandidateDrawerById
        project={project}
        candidateId={selectedCandidateId}
        onClose={closeCandidate}
        onChanged={() => void queryClient.invalidateQueries({ queryKey: reportApi.REPORT_KEY(project.id) })}
      />
    </ReportSection>
  );
}
