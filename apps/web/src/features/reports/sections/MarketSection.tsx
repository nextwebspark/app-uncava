import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as talentMapApi from "../../talentmap/api/talentMapApi";
import type { ReportMarket, SeniorityLevel, TalentHub } from "../api/types";
import { BarList } from "../components/BarList";
import { ChartEmpty } from "../components/ChartEmpty";
import { HubDrawer } from "../components/HubDrawer";
import { HubMapPanel } from "../components/HubMapPanel";
import { KpiTile, KpiTileRow } from "../components/KpiTiles";
import { MarketSliceDrawer, type SliceSelection } from "../components/MarketSliceDrawer";
import { ReportCard } from "../components/ReportCard";
import { ReportSection } from "../components/ReportSection";
import { SectorSeniorityHeatmap } from "../components/SectorSeniorityHeatmap";
import { SectorTreemap } from "../components/SectorTreemap";
import { percent } from "../lib/figures";
import { marketStats, TOP_HUBS } from "../lib/marketStats";
import { reportsWording } from "../wording";

/** Where does the universe actually sit? Sector by seniority, then by country. */
export function MarketSection({
  market,
  universeCount,
  executivesMapped,
  currency,
  projectId,
}: {
  market: ReportMarket;
  universeCount: number;
  executivesMapped: number;
  /** The report's currency, for the median a country's drawer states. */
  currency: string;
  projectId: string;
}) {
  const stats = marketStats(market);
  const [slice, setSlice] = useState<SliceSelection | null>(null);
  const [hub, setHub] = useState<TalentHub | null>(null);
  const highestMedian = Math.max(0, ...market.hubs.map((h) => h.medianPackage ?? 0));
  // Whether this deployment offers a map at all. Cached for the session: it is deployment config,
  // not mandate data, and it cannot change while the reader is on the page.
  const mapConfig = useQuery({
    queryKey: talentMapApi.TALENT_MAP_CONFIG_KEY,
    queryFn: ({ signal }) => talentMapApi.getTalentMapConfig(signal),
    staleTime: Infinity,
  });
  const mapToken = mapConfig.data?.enabled ? mapConfig.data.publicToken : null;

  const handleCell = (sector: string, level: SeniorityLevel) =>
    setSlice({
      sector,
      level,
      count: market.cells.find((c) => c.sector === sector && c.level === level)?.count ?? 0,
      slice: market.slices.find((s) => s.sector === sector && s.level === level),
    });
  const handleHub = (country: string) => setHub(market.hubs.find((h) => h.country === country) ?? null);

  return (
    <ReportSection
      question={reportsWording.text("marketSection.question")}
      lede={
        stats.deepest ? (
          <>
            {reportsWording.rich(
              "marketSection.lede",
              {
                sector: stats.deepest.sector,
                level: stats.deepest.level,
                boardTotal: stats.boardTotal,
                sectors: market.sectors.length,
                empty: stats.emptyCells,
                cells: stats.totalCells,
              },
              { b: (chunks) => <b>{chunks}</b> },
            )}
          </>
        ) : (
          reportsWording.text("marketSection.noExecutiveHasBothA")
        )
      }
    >
      <KpiTileRow>
        <KpiTile
          tone="lead"
          label={reportsWording.text("marketSection.deepestPocket")}
          value={stats.deepest?.count ?? "—"}
          sub={stats.deepest ? reportsWording.text("marketSection.sectorLevel", { sector: stats.deepest.sector, level: stats.deepest.level }) : reportsWording.text("marketSection.nothingPlacedYet")}
        />
        <KpiTile label={reportsWording.text("marketSection.emptyPockets")} value={stats.emptyCells} unit={`/${stats.totalCells}`} sub={reportsWording.text("marketSection.sectorSeniorityPairs")} />
        <KpiTile tone="alarm" label={reportsWording.text("marketSection.boardLevelTotal")} value={stats.boardTotal} sub={reportsWording.text("marketSection.acrossAllSectorsCountSectors", { sectorsCount: market.sectors.length })} />
        <KpiTile
          tone="positive"
          label={reportsWording.text("marketSection.placedInTheMatrix")}
          value={stats.placed}
          unit={`/${executivesMapped}`}
          sub={reportsWording.text("marketSection.ofMappedExecutives", {
            percent: percent(stats.placed, executivesMapped),
          })}
        />
      </KpiTileRow>

      <ReportCard
        title={reportsWording.text("marketSection.sectorSeniority")}
        caption={reportsWording.text("marketSection.executivesPlacedHatchedNoExecutive", { placed: stats.placed })}
        note={
          market.withoutSector + market.withoutSeniority > 0 ? (
            <>
              {reportsWording.rich("marketSection.onlyAnExecutiveWithBoth", { withoutSector: market.withoutSector, withoutSeniority: market.withoutSeniority }, {
                b: (chunks) => <b>{chunks}</b>,
                b2: (chunks) => <b>{chunks}</b>,
              })}
            </>
          ) : undefined
        }
      >
        {stats.rows.length > 0 ? (
          <SectorSeniorityHeatmap sectors={stats.sectors} rows={stats.rows} onSelect={handleCell} />
        ) : (
          <ChartEmpty>
            {market.sectors.length === 0
              ? reportsWording.text("marketSection.noExecutiveIsMappedAt")
              : reportsWording.text("marketSection.noExecutiveMappedAtA")}
          </ChartEmpty>
        )}
      </ReportCard>

      <ReportCard
        title={reportsWording.text("marketSection.whereTalentSits")}
        caption={reportsWording.text("marketSection.hubsCaption", {
          located: stats.located,
          hubsCount: market.hubs.length,
          unlocated: market.unlocated,
        })}
        note={
          market.hubs.length > 0 ? (
            <>
              {reportsWording.rich(
                "marketSection.hubsNote",
                {
                  topPct: stats.topHubsPct,
                  topCount: Math.min(TOP_HUBS, market.hubs.length),
                  hubs: stats.topHubs.join(", "),
                  elsewhere: market.elsewhere,
                },
                { b: (chunks) => <b>{chunks}</b> },
              )}
            </>
          ) : (
            reportsWording.text("marketSection.nobodyHasACountryOn")
          )
        }
      >
        <div className="mt-3.5 grid items-center gap-6 lg:grid-cols-[1.2fr_1fr]">
          {mapToken && (
            <HubMapPanel hubs={market.hubs} accessToken={mapToken} selectedCountry={hub?.country ?? null} onSelect={handleHub} />
          )}
          <BarList
            rows={market.hubs.map((h) => ({
              key: h.country,
              label: h.country,
              count: h.count,
              title: reportsWording.text("marketSection.countExecutivesInCountryClick", { count: h.count, country: h.country }),
            }))}
            onSelect={(row) => handleHub(row.key)}
          />
        </div>
      </ReportCard>

      <SectorTreemap rows={market.companiesBySector} universeCount={universeCount} />

      <MarketSliceDrawer selection={slice} projectId={projectId} onClose={() => setSlice(null)} />
      <HubDrawer
        hub={hub}
        located={stats.located}
        currency={currency}
        highestMedian={highestMedian}
        projectId={projectId}
        onClose={() => setHub(null)}
      />
    </ReportSection>
  );
}
