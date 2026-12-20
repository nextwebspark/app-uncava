import type { TalentHub } from "../api/types";
import { formatCompactMoney, percent } from "../lib/figures";
import { DrawerKpi, DrawerKpis, DrawerLink, DrawerListRow, DrawerMeter, DrawerSection, ReportDrawer } from "./ReportDrawer";
import { StackedBar } from "./StackedBar";
import { reportsWording } from "../wording";

const DEPTH_FILL = ["bg-u-accent", "bg-u-border-strong", "bg-u-text3", "bg-u-seq-2", "bg-u-seq-1"];

/** One country opened: how much of the map sits there, who is in it, how senior, and who employs it. */
export function HubDrawer({
  hub,
  located,
  currency,
  highestMedian,
  projectId,
  onClose,
}: {
  hub: TalentHub | null;
  /** Everyone with a place on file, the share's denominator. */
  located: number;
  currency: string;
  /** The best-paid hub's median, which the compensation meter is drawn against. */
  highestMedian: number;
  projectId: string;
  onClose: () => void;
}) {
  const share = hub ? percent(hub.count, located) : 0;
  return (
    <ReportDrawer
      open={hub !== null}
      onClose={onClose}
      eyebrow={reportsWording.text("hubDrawer.market")}
      title={hub?.country ?? ""}
      subtitle={hub ? reportsWording.text("hubDrawer.executivesOfLocatedTalent", { count: hub.count, share }) : ""}
    >
      {hub && (
        <>
          <DrawerSection>
            <DrawerKpis columns={2}>
              <DrawerKpi value={hub.count} label={reportsWording.text("hubDrawer.execs")} />
              <DrawerKpi value={`${share}%`} label={reportsWording.text("hubDrawer.share")} />
              <DrawerKpi value={shareOf(hub.female, hub.recordedGender)} label={reportsWording.text("hubDrawer.femaleRecorded")} />
              <DrawerKpi value={`${percent(hub.interested, hub.count)}%`} label={reportsWording.text("hubDrawer.interested")} />
            </DrawerKpis>
          </DrawerSection>
          <DrawerSection label={reportsWording.text("hubDrawer.marketPosition")}>
            <div className="flex flex-col gap-[9px]">
              {hub.medianPackage !== null && highestMedian > 0 && (
                <DrawerMeter
                  label={reportsWording.text("hubDrawer.medianPackage")}
                  pct={(hub.medianPackage / highestMedian) * 100}
                  valueLabel={formatCompactMoney(currency, hub.medianPackage)}
                  fillClass="bg-u-accent"
                />
              )}
              <DrawerMeter
                label={
                  hub.localNationalConfirmed === null
                    ? reportsWording.text("hubDrawer.gccNationalsHeldBackSo")
                    : reportsWording.text("hubDrawer.gccNationalsConfirmed", {
                      localNationalConfirmed: hub.localNationalConfirmed,
                    })
                }
                pct={percent(hub.gccNationals ?? 0, hub.localNationalConfirmed ?? 0)}
                valueLabel={shareOf(hub.gccNationals, hub.localNationalConfirmed)}
                fillClass="bg-u-border-strong"
              />
            </div>
          </DrawerSection>
          <DrawerSection label={reportsWording.text("hubDrawer.talentDepthByLevel")}>
            <StackedBar
              segments={hub.depth.map((d, i) => ({ label: d.level, count: d.count, fillClass: DEPTH_FILL[i % DEPTH_FILL.length] }))}
            />
          </DrawerSection>
          {hub.employers.length > 0 && (
            <DrawerSection label={reportsWording.text("hubDrawer.topEmployersMappedHere")}>
              {hub.employers.map((c) => (
                <DrawerListRow key={c}>{c}</DrawerListRow>
              ))}
            </DrawerSection>
          )}
          <DrawerLink to={`/projects/${projectId}/companies/universe`}>
            {reportsWording.text("hubDrawer.openCountryOnTheMap", {
              country: hub.country,
            })}
          </DrawerLink>
        </>
      )}
    </ReportDrawer>
  );
}

/** A dash where nobody is counted, or where the server held the share back so no one is identifiable. */
function shareOf(count: number | null, of: number | null): string {
  return count === null || of === null || of === 0 ? "—" : `${percent(count, of)}%`;
}
