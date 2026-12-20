import { useState } from "react";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { CompanyLogo } from "../../../components/ui/CompanyLogo";
import { SelectionCheckbox } from "../../../components/ui/SelectionCheckbox";
import { cn } from "../../../lib/cn";
import { formatNumber } from "../../../lib/format";
import type { TriageCompanyStatus } from "../../triage/api/types";
import { OFFERED_TRIAGE_STAGES, TRIAGE_STAGES } from "../../triage/lib/triageStages";
import { isStageOffered } from "../../triage/lib/triageVocabulary";
import { companyKey, type AssistantProposal, type ProposalOutcome, type ProposedCompany } from "../api/types";
import { assistantWording } from "../wording";

const STAGE_BY_STATUS = new Map(TRIAGE_STAGES.map((stage) => [stage.status, stage]));

const ACCEPT_LABELS: Record<TriageCompanyStatus, string> = {
  get inUniverse() { return assistantWording.text("assistantProposalCard.universe"); },
  get shortlisted() { return assistantWording.text("assistantProposalCard.shortlist"); },
  get declined() { return assistantWording.text("assistantProposalCard.decline"); },
};

/**
 * The companies an answer proposed, each with a tick box, and a button per stage to file the ticked
 * ones. It writes nothing itself; once filed it shows the outcome instead of the buttons.
 */
export function AssistantProposalCard({
  proposal,
  outcome,
  filing,
  onAccept,
}: {
  proposal: AssistantProposal;
  outcome: ProposalOutcome | null;
  filing: boolean;
  onAccept: (companyIds: string[], status: TriageCompanyStatus) => void;
}) {
  const [ticked, setTicked] = useState<string[]>(() =>
    proposal.companies.filter((company) => !company.stage).map(companyKey),
  );
  const allHeld = proposal.companies.length > 0 && proposal.companies.every((company) => company.stage);

  if (outcome) {
    return (
      <div className="flex gap-2.5 rounded-[9px] border border-u-border bg-u-raised px-3 py-2.5">
        <Icon d={ICONS.check} size={13} className="mt-0.5 flex-none text-u-direct" />
        <p className="font-sans text-[11.5px] leading-[1.5] text-u-text2">{outcomeLine(outcome)}</p>
      </div>
    );
  }

  if (proposal.companies.length === 0) {
    return null;
  }

  const toggle = (id: string) =>
    setTicked((current) =>
      current.includes(id) ? current.filter((held) => held !== id) : [...current, id],
    );

  return (
    <div className="overflow-hidden rounded-[11px] border border-u-accent bg-u-surface shadow-u-e3">
      <div className="border-b border-u-border bg-u-inferred-tint px-3 py-2.5">
        <p className="font-sans text-[12.5px] font-semibold text-u-text">{proposal.title}</p>
        <p className="mt-[3px] font-mono text-[11px] text-u-text3">{compositionLine(proposal.companies)}</p>
      </div>

      <ul className="max-h-[258px] overflow-y-auto">
        {proposal.companies.map((company) => {
          const key = companyKey(company);
          const on = ticked.includes(key);
          const held = company.stage ? STAGE_BY_STATUS.get(company.stage) : undefined;
          const namedStage = held && isStageOffered(held.status) ? held : undefined;
          return (
            <li
              key={key}
              className={cn(
                "flex items-center gap-2.5 border-b border-u-border px-3 py-2.5",
                on && "bg-u-inferred-tint",
              )}
            >
              <SelectionCheckbox
                checked={on}
                disabled={Boolean(held)}
                label={
                  namedStage
                    ? assistantWording.text("assistantProposalCard.companyNameIsAlreadyLabel", {
                      companyName: company.companyName,
                      label: namedStage.label,
                    })
                    : held
                      ? assistantWording.text("assistantProposalCard.companyNameIsAlreadyInThis", {
                        companyName: company.companyName,
                      })
                      : assistantWording.text("assistantProposalCard.includeCompanyName", {
                        companyName: company.companyName,
                      })
                }
                onChange={() => toggle(key)}
              />
              <CompanyLogo name={company.companyName} logo={company.logoUrl} size={22} />
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "truncate font-sans text-[12.5px] font-medium text-u-text",
                    !on && "opacity-55",
                  )}
                >
                  {company.companyName}
                  {company.apolloAccountId == null && company.linkedinSlug && (
                    <a
                      href={`https://www.linkedin.com/company/${company.linkedinSlug}`}
                      target="_blank"
                      rel="noreferrer"
                      title={assistantWording.text("assistantProposalCard.foundOnLinkedInNotYet")}
                      className="ms-1.5 rounded bg-u-inferred-tint px-1 py-px align-middle font-mono text-[9.5px] font-normal text-u-inferred hover:underline"
                    >
                      LinkedIn
                    </a>
                  )}
                  {held && (
                    <span
                      title={namedStage ? assistantWording.text("assistantProposalCard.alreadyInThisMandateAs", { label: namedStage.label }) : assistantWording.text("assistantProposalCard.alreadyInThisMandate")}
                      className={cn(
                        "ms-1.5 rounded bg-u-raised px-1 py-px align-middle font-mono text-[9.5px] font-normal text-u-text2",
                        namedStage?.status === "declined" && "text-u-offlimits",
                      )}
                    >
                      {namedStage?.label ?? assistantWording.text("assistantProposalCard.inMandate")}
                    </span>
                  )}
                </p>
                <p className="truncate font-mono text-[10.5px] text-u-text3">{meta(company)}</p>
                {company.operates && company.operates !== company.companyName && (
                  <p className="truncate font-sans text-[11px] text-u-text2">
                    {assistantWording.text("assistantProposalCard.operatesOperates", {
                      operates: company.operates,
                    })}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-u-border bg-u-raised px-3 py-2.5">
        <p className="mb-[7px] font-mono text-[11px] text-u-text3">
          {allHeld
            ? assistantWording.text("assistantProposalCard.allAlreadyInThisMandate")
            : acceptCountLabel(ticked.length)}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {OFFERED_TRIAGE_STAGES.map((stage) => (
            <button
              key={stage.status}
              type="button"
              disabled={filing || ticked.length === 0}
              onClick={() => onAccept(ticked, stage.status)}
              title={assistantWording.text("assistantProposalCard.fileTheSelectedCompaniesAs", { label: stage.label })}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border border-u-border-strong bg-u-surface px-2.5 py-1.5 font-sans text-[11.5px] font-medium transition disabled:opacity-40",
                stage.status === "declined"
                  ? "text-u-offlimits hover:border-u-offlimits"
                  : "text-u-text2 hover:border-u-inferred hover:text-u-text",
              )}
            >
              <Icon d={stage.icon} size={12} />
              {ACCEPT_LABELS[stage.status]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** One sentence for what was filed, shared with the toast so the two never drift apart. */
export function outcomeLine(outcome: ProposalOutcome): string {
  const stage = TRIAGE_STAGES.find((one) => one.status === (outcome.status ?? "inUniverse"));
  return assistantWording.text("assistantProposalCard.outcomeLine", {
    added: outcome.added,
    label: stage?.label ?? assistantWording.text("assistantProposalCard.inUniverse"),
    skipped: outcome.skipped,
  });
}

/** "6 suggested · 2 already in this position · 3 from LinkedIn", per the mockup's line under the title. */
export function compositionLine(companies: ProposedCompany[]): string {
  const held = companies.filter((company) => company.stage).length;
  const researched = companies.filter((company) => !company.apolloAccountId).length;
  return assistantWording.text("assistantProposalCard.compositionLine", { count: companies.length, held, researched });
}

/** `!= null` because zero is a real headcount. */
function meta(company: ProposedCompany): string {
  return assistantWording.text("assistantProposalCard.companyMeta", {
    located: company.country ? "yes" : "no",
    country: company.country ?? "",
    known: company.employees != null ? "yes" : "no",
    employees: company.employees ?? 0,
    staff: company.employees != null ? formatNumber(company.employees) : "",
  });
}

function acceptCountLabel(count: number): string {
  return count === 0 ? assistantWording.text("common.nothingSelected") : assistantWording.text("assistantProposalCard.fileCompaniesAs", { count });
}
