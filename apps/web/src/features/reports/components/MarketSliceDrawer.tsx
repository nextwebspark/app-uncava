import { ICONS } from "../../../components/layout/Icon";
import type { MarketSlice, SeniorityLevel } from "../api/types";
import { sliceInterest } from "../lib/marketStats";
import { usePipelineCatalog } from "../../workspace/lib/usePipelineCatalog";
import { DrawerContext, DrawerLink, DrawerListRow, DrawerPersonRow, DrawerSection, ReportDrawer } from "./ReportDrawer";
import { ReportGap } from "./ReportGap";
import { StackedBar } from "./StackedBar";
import { reportsWording } from "../wording";

export interface SliceSelection {
  sector: string;
  level: SeniorityLevel;
  count: number;
  slice: MarketSlice | undefined;
}

/** One cell of the heat matrix opened: who is mapped there, at which companies, and where each stands. */
export function MarketSliceDrawer({
  selection,
  projectId,
  onClose,
}: {
  selection: SliceSelection | null;
  projectId: string;
  onClose: () => void;
}) {
  const sector = selection?.sector ?? "";
  /** @untranslated A seniority level the server names; only drawn while a selection is open. */
  const level = selection?.level ?? "Board";
  const count = selection?.count ?? 0;
  const companies = selection?.slice?.companies ?? [];
  const executives = selection?.slice?.executives ?? [];
  const { catalog } = usePipelineCatalog();
  const interest = sliceInterest(executives, catalog);
  // The server lists a capped number of a cell's executives but counts them all, so a big slice is
  // said to be a sample rather than letting the bar and the roster pass for the whole of it.
  const sampled = executives.length < count ? ` · first ${executives.length} of ${count}` : "";

  return (
    <ReportDrawer
      open={selection !== null}
      onClose={onClose}
      eyebrow={reportsWording.text("marketSliceDrawer.marketSlice")}
      title={`${sector} · ${level}`}
      subtitle={reportsWording.text("marketSliceDrawer.mappedCount", {
        count,
        companies: companies.length,
      })}
    >
      {count === 0 ? (
        <ReportGap icon={ICONS.searchX} title={reportsWording.text("marketSliceDrawer.noExecutivesIdentifiedInThis")}>
          <DrawerContext label={reportsWording.text("marketSliceDrawer.context")}>
            {reportsWording.text("marketSliceDrawer.isInScopeButHas", {
              sector,
              level,
              sectorLower: sector.toLowerCase(),
            })}
          </DrawerContext>
        </ReportGap>
      ) : (
        <>
          {executives.length > 0 && (
            <>
              <DrawerSection label={reportsWording.text("marketSliceDrawer.interestInThisSliceSampled", { sampled })}>
                <StackedBar
                  segments={[
                    { label: reportsWording.text("marketSliceDrawer.interested"), count: interest.interested, fillClass: "bg-u-direct" },
                    { label: reportsWording.text("marketSliceDrawer.notYet"), count: interest.passive, fillClass: "bg-u-border-strong" },
                    { label: reportsWording.text("common.outOfProcess"), count: interest.closed, fillClass: "bg-u-offlimits" },
                  ]}
                />
              </DrawerSection>
              <DrawerSection label={reportsWording.text("marketSliceDrawer.executivesInThisSliceSampled", { sampled })}>
                {executives.map((e) => (
                  <DrawerPersonRow key={e.id} name={e.fullName} detail={`${e.company ?? reportsWording.text("marketSliceDrawer.noEmployerOnFile")} · ${level}`} status={e} />
                ))}
              </DrawerSection>
            </>
          )}
          {companies.length > 0 && (
            <DrawerSection label={reportsWording.text("marketSliceDrawer.companiesContributing")}>
              {companies.map((c) => (
                <DrawerListRow key={c}>{c}</DrawerListRow>
              ))}
            </DrawerSection>
          )}
          <DrawerLink to={`/projects/${projectId}/companies/universe`}>
            {reportsWording.text("marketSliceDrawer.openTheseCountExecutivesIn", {
              count,
            })}
          </DrawerLink>
        </>
      )}
    </ReportDrawer>
  );
}
