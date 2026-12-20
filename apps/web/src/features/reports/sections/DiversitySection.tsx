import { useState } from "react";
import type { ReportDiversity } from "../api/types";
import { ChartEmpty } from "../components/ChartEmpty";
import { GenderPyramid } from "../components/GenderPyramid";
import { KpiTile, KpiTileRow } from "../components/KpiTiles";
import { LockedBenchmarkCard } from "../components/LockedBenchmarkCard";
import { NationalityDonut } from "../components/NationalityDonut";
import { NationalityDots } from "../components/NationalityDots";
import { ReportCard } from "../components/ReportCard";
import { Figure, ReportSection } from "../components/ReportSection";
import { ReportSelect } from "../components/ReportSelect";
import {
  ALL_LEVELS_FILTER,
  feasibility,
  type Feasibility,
  genderStats,
  levelFilterOptions,
  LOCAL_REQUIREMENTS,
  localisationStats,
  nationalityStats,
  requirementOf,
} from "../lib/diversityStats";
import { percent } from "../lib/figures";
import { useCountUp } from "../lib/useCountUp";
import { reportsWording } from "../wording";

/**
 * Who is in the mapped pool, counted only from what the team recorded or confirmed (#1468): local-national status for
 * localisation, citizenship by country, gender by level. The server folds every group smaller than three.
 */
export function DiversitySection({ diversity }: { diversity: ReportDiversity }) {
  const [requirement, setRequirement] = useState<string>(LOCAL_REQUIREMENTS[0].id);
  const [level, setLevel] = useState(ALL_LEVELS_FILTER);
  const local = localisationStats(diversity);
  const nationality = nationalityStats(diversity);
  const gender = genderStats(diversity);
  const fit = feasibility(diversity, { requirement, level });
  const other = diversity.otherGroupLabel;
  const smallest = diversity.smallestGroup;
  // Nothing confirmed to check a requirement against: the card states the gap rather than measuring zero of zero.
  const nothingConfirmed = local.base === 0;
  const nothingRecorded = nationality.total === 0;

  return (
    <ReportSection
      question={reportsWording.text("diversitySection.question")}
      findingLabel={reportsWording.text("common.atTheseSettings")}
      finding={
        <>
          {gender.recorded > 0 && (
            <>
              {reportsWording.rich(
                "diversitySection.findingGender",
                {
                  femalePct: gender.femalePct,
                  thinnest: gender.thinnest ? "yes" : "no",
                  level: gender.thinnest?.level ?? "",
                  levelPct: gender.thinnest?.femalePct ?? 0,
                },
                { f: (chunks) => <Figure>{chunks}</Figure> },
              )}{" "}
            </>
          )}
          {nothingConfirmed ? (
            local.heldBack > 0 ? (
              <>{reportsWording.text("diversitySection.tooFewExecutivesHaveLocalNational")}</>
            ) : (
              <>{reportsWording.text("diversitySection.nobodysLocalNationalStatusIsConfirmed")}</>
            )
          ) : (
            <>
              {reportsWording.rich(
                "diversitySection.findingLocal",
                { gccPct: local.gccPct, base: local.base, unconfirmed: local.unconfirmed },
                { f: (chunks) => <Figure>{chunks}</Figure> },
              )}
            </>
          )}
          {nationality.largest && (
            <>
              {" "}
              {reportsWording.rich(
                "diversitySection.findingNationality",
                {
                  total: nationality.total,
                  majority: nationality.largestPct > 50 ? "yes" : "no",
                  largest: nationality.largest.nationality,
                  largestPct: nationality.largestPct,
                },
                { f: (chunks) => <Figure>{chunks}</Figure> },
              )}
            </>
          )}
        </>
      }
      lede={
        <>
          {reportsWording.rich("diversitySection.everyFigureHereCountsOnly", { smallest, other }, {
            b: (chunks) => <b>{chunks}</b>,
            b2: (chunks) => <b>{chunks}</b>,
          })}
        </>
      }
    >
      <KpiTileRow>
        <KpiTile
          tone="lead"
          label={reportsWording.text("diversitySection.femaleOverall")}
          value={gender.recorded === 0 ? "—" : gender.femalePct}
          unit={gender.recorded === 0 ? undefined : "%"}
          sub={
            gender.recorded === 0
              ? gender.heldBack > 0
                ? reportsWording.text("diversitySection.recordedHeldBackSoNo", { heldBack: gender.heldBack })
                : reportsWording.text("diversitySection.noGenderRecordedYet")
              : reportsWording.text("diversitySection.femaleOfRecorded", {
                female: gender.female,
                recorded: gender.recorded,
                heldBack: gender.heldBack,
              })
          }
        />
        {gender.thinnest && (
          <KpiTile
            label={reportsWording.text("diversitySection.femaleLevel", { level: gender.thinnest.level })}
            value={gender.thinnest.femalePct}
            unit="%"
            tone="alarm"
            sub={reportsWording.text("diversitySection.thinnestLevelRecorded", {
              recorded: gender.thinnest.recorded,
            })}
          />
        )}
        <KpiTile label={reportsWording.text("common.uaeNationals")} value={local.uae} unit={`/${local.base}`} sub={reportsWording.text("diversitySection.withLocalNationalStatusConfirmed")} />
        <KpiTile label={reportsWording.text("common.ksaNationals")} value={local.ksa} unit={`/${local.base}`} sub={reportsWording.text("diversitySection.withLocalNationalStatusConfirmed")} />
        <KpiTile
          tone="positive"
          label={reportsWording.text("diversitySection.gccNationalsOverall")}
          value={nothingConfirmed ? "—" : local.gccPct}
          unit={nothingConfirmed ? undefined : "%"}
          sub={reportsWording.text("diversitySection.gccOfConfirmed", {
            gcc: local.gcc,
            base: local.base,
            unconfirmed: local.unconfirmed,
            heldBack: local.heldBack,
          })}
        />
      </KpiTileRow>

      <ReportCard
        title={reportsWording.text("diversitySection.localisationFeasibilityChecker")}
        caption={reportsWording.text("diversitySection.howManyMappedExecutivesQualify")}
        action={
          nothingConfirmed ? undefined : (
            <>
              <ReportSelect
                aria-label={reportsWording.text("diversitySection.localNationalRequirement")}
                value={requirement}
                onChange={(e) => setRequirement(e.target.value)}
              >
                {LOCAL_REQUIREMENTS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </ReportSelect>
              <ReportSelect aria-label={reportsWording.text("diversitySection.seniorityLevel")} value={level} onChange={(e) => setLevel(e.target.value)}>
                {levelFilterOptions(diversity).map((l) => (
                  <option key={l} value={l}>
                    {l === ALL_LEVELS_FILTER ? reportsWording.text("diversitySection.allLevelsOption") : l}
                  </option>
                ))}
              </ReportSelect>
            </>
          )
        }
        note={
          nothingConfirmed ? (
            <>
              {reportsWording.text("diversitySection.aRequirementCanOnlyBe")}
            </>
          ) : (
            <>
              {reportsWording.rich(
                "diversitySection.feasibilityNote",
                {
                  requirement: requirementOf(requirement).id,
                  all: level === ALL_LEVELS_FILTER ? "yes" : "no",
                  level,
                  qualifying: fit.qualifying,
                  scope: fit.scope,
                  unconfirmed: fit.unconfirmedInScope,
                  heldBack: local.heldBack,
                },
                { b: (chunks) => <b>{chunks}</b> },
              )}
            </>
          )
        }
      >
        {nothingConfirmed ? (
          <ChartEmpty>
            {local.heldBack > 0
              ? reportsWording.text("diversitySection.tooFewExecutivesHaveLocal")
              : reportsWording.text("diversitySection.nobodyOnThisMandateHas")}
          </ChartEmpty>
        ) : (
          <FeasibilityBody fit={fit} requirement={requirement} level={level} />
        )}
      </ReportCard>

      <ReportCard
        title={reportsWording.text("diversitySection.nationalityMix")}
        caption={
          nothingRecorded
            ? nationality.heldBack > 0
              ? reportsWording.text("diversitySection.recordedHeldBackSoNo", { heldBack: nationality.heldBack })
              : reportsWording.text("diversitySection.noNationalityRecordedOnThis")
            : reportsWording.text("diversitySection.citizenshipByCountryNTotal", { total: nationality.total })
        }
        note={
          nothingRecorded && nationality.heldBack === 0 ? (
            <>
              {reportsWording.text("diversitySection.nationalityIsCitizenshipRecordedOn")}
            </>
          ) : (
            <>
              {reportsWording.text("diversitySection.nationalityNote", {
                folded: nationality.foldedCountries,
                smallest,
                other,
                heldBack: nationality.heldBack,
              })}
            </>
          )
        }
      >
        {nothingRecorded ? (
          <ChartEmpty>
            {nationality.heldBack > 0
              ? reportsWording.text("diversitySection.tooFewNationalitiesAreRecorded")
              : reportsWording.text("diversitySection.nobodyOnThisMandateHasA")}
          </ChartEmpty>
        ) : (
          <NationalityDonut rows={diversity.nationalities} total={nationality.total} largest={nationality.largest} />
        )}
      </ReportCard>

      <ReportCard
        title={reportsWording.text("diversitySection.genderThroughTheSeniorityPipeline")}
        caption={
          gender.recorded === 0
            ? gender.heldBack > 0
              ? reportsWording.text("diversitySection.recordedHeldBackSoNo", { heldBack: gender.heldBack })
              : reportsWording.text("diversitySection.noGenderRecordedOnThis")
            : reportsWording.text("diversitySection.femaleOfRecordedAggregateOnly", {
              femalePct: gender.femalePct,
              recorded: gender.recorded,
            })
        }
        note={
          gender.recorded === 0 && gender.heldBack === 0 ? (
            <>
              {reportsWording.text("diversitySection.genderIsRecordedOnAn")}
            </>
          ) : (
            <>
              {reportsWording.rich(
                "diversitySection.genderNote",
                {
                  unrecorded: gender.unrecorded,
                  smallest,
                  other,
                  heldBack: gender.heldBack,
                  withoutLevel: gender.recordedWithoutLevel,
                },
                { b: (chunks) => <b>{chunks}</b> },
              )}
            </>
          )
        }
      >
        {gender.recorded === 0 && gender.heldBack === 0 ? (
          <ChartEmpty>{reportsWording.text("diversitySection.nobodyOnThisMandateHasAGender")}</ChartEmpty>
        ) : gender.levels.length === 0 ? (
          <ChartEmpty>{reportsWording.text("diversitySection.tooFewGendersAreRecorded")}</ChartEmpty>
        ) : (
          <GenderPyramid stats={gender} />
        )}
      </ReportCard>

      <LockedBenchmarkCard>
        {reportsWording.rich("diversitySection.bCrossMandateDiversityBenchmark", {}, {
          b: (chunks) => <b>{chunks}</b>,
        })}
      </LockedBenchmarkCard>
    </ReportSection>
  );
}

/** The checker's figures and squares. Its own component so the counters only run when it is drawn. */
function FeasibilityBody({ fit, requirement, level }: { fit: Feasibility; requirement: string; level: string }) {
  const qualifying = useCountUp(fit.qualifying);
  const share = useCountUp(percent(fit.qualifying, fit.scope));
  const scopeLabel = level === ALL_LEVELS_FILTER ? reportsWording.text("diversitySection.allLevels") : level;

  return (
    <>
      <KpiTileRow columns={2} className="mt-3.5">
        <KpiTile
          tone="lead"
          label={reportsWording.text("diversitySection.qualifyingExecutives")}
          value={Math.round(qualifying)}
          unit={`/${fit.scope}`}
          sub={`${requirementOf(requirement).label} · ${scopeLabel}`}
        />
        <KpiTile
          label={reportsWording.text("diversitySection.shareOfThisScope")}
          value={Math.round(share)}
          unit="%"
          sub={reportsWording.text("diversitySection.ofEveryoneWithLocal", {
            all: level === ALL_LEVELS_FILTER ? "yes" : "no",
            level,
          })}
        />
      </KpiTileRow>
      {fit.byLevel.length === 0 ? (
        <ChartEmpty>{reportsWording.text("diversitySection.noExecutiveWithLocalNational")}</ChartEmpty>
      ) : (
        <>
          <div className="mb-3 mt-5 text-xs text-u-text3">
            {reportsWording.text("diversitySection.whereTheySitByLevel", {
              requirement: requirementOf(requirement).label,
            })}
          </div>
          <NationalityDots feasibility={fit} />
        </>
      )}
    </>
  );
}
