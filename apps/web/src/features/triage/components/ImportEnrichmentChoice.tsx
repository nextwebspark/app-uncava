import { useQuery } from "@tanstack/react-query";
import { CheckBox } from "../../../components/ui/FilterCheckRow";
import { Spinner } from "../../../components/ui";
import { cn } from "../../../lib/cn";
import * as importApi from "../api/importApi";
import type {
  ImportEnrichmentOffer,
  ImportEnrichmentProgress,
  ImportEnrichmentQueued,
  ImportPreview,
  ProposedColumnMapping,
} from "../api/importTypes";
import { companiesWording } from "../wording";
import { formatNumber } from "../../../lib/language/format";

const PROGRESS_EVERY_MS = 3000;

/** What enriching this file would look up, read off the columns as they are mapped now. */
export interface EnrichmentLinks {
  profiles: number;
  companies: number;
  total: number;
}

/** Where the box stands: why it cannot be ticked, if it cannot. */
export type EnrichmentBlock = "noLinks" | "tooMany" | null;

export function enrichmentLinksOf(preview: ImportPreview, mappings: readonly ProposedColumnMapping[]): EnrichmentLinks {
  const countOf = (field: string, pick: (index: number) => number) => {
    const mapped = mappings.find((mapping) => mapping.targetField === field);
    return mapped ? pick(mapped.index) : 0;
  };
  const column = (index: number) => preview.columns.find((candidate) => candidate.index === index);
  const profiles = preview.enrichment.profilesOffered
    ? countOf("candidateLinkedin", (index) => column(index)?.linkedinProfileCount ?? 0)
    : 0;
  const companies = preview.enrichment.companiesOffered
    ? countOf("companyLinkedin", (index) => column(index)?.linkedinCompanyCount ?? 0)
    : 0;
  return { profiles, companies, total: profiles + companies };
}

export function enrichmentBlockOf(offer: ImportEnrichmentOffer, links: EnrichmentLinks): EnrichmentBlock {
  if (links.total === 0) return "noLinks";
  if (links.total > offer.autoEnrichLimit) return "tooMany";
  return null;
}

/**
 * The mapping step's "Enrich from LinkedIn" box: ticked by default, and greyed out — unticked — when the file names
 * no LinkedIn link or more than one import enriches. Fills empty fields only; the file's own values are kept.
 */
export function ImportEnrichmentChoice({
  offer,
  links,
  checked,
  onChange,
  error,
}: {
  offer: ImportEnrichmentOffer;
  links: EnrichmentLinks;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}) {
  const block = enrichmentBlockOf(offer, links);
  const isDisabled = block !== null;
  const isTicked = checked && !isDisabled;
  const isOverAllowance = isTicked && offer.allowanceLeft !== null && links.total > offer.allowanceLeft;

  return (
    <div className="rounded-lg border border-u-border px-3 py-2.5">
      <label className={cn("flex items-start gap-2.5", isDisabled ? "cursor-not-allowed" : "cursor-pointer")}>
        <span className="relative mt-px grid flex-none place-items-center">
          <input
            type="checkbox"
            checked={isTicked}
            disabled={isDisabled}
            onChange={(event) => onChange(event.target.checked)}
            className="peer absolute inset-0 z-10 cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />
          <span
            className={cn(
              "rounded peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-u-accent",
              isDisabled && "opacity-50",
            )}
          >
            <CheckBox checked={isTicked} />
          </span>
        </span>
        <span className={cn("flex min-w-0 flex-col gap-0.5", isDisabled && "opacity-60")}>
          <span className="font-sans text-body text-u-text">
            {companiesWording.text("importEnrichmentChoice.imOkayWithEnrichingPeople")}
          </span>
          <span className="font-mono text-meta text-u-text3">{hintOf(block, links, offer)}</span>
        </span>
      </label>
      {isOverAllowance && !error && (
        <p className="ml-6.5 mt-1.5 font-mono text-meta text-u-offlimits">
          {companiesWording.text("importEnrichmentChoice.onlyLookupsAreLeftThis", {
            allowanceLeft: formatNumber(offer.allowanceLeft ?? 0),
          })}
        </p>
      )}
      {error && (
        <p role="alert" className="ml-6.5 mt-1.5 font-mono text-meta text-u-offlimits">
          {error}
        </p>
      )}
    </div>
  );
}

function hintOf(block: EnrichmentBlock, links: EnrichmentLinks, offer: ImportEnrichmentOffer): string {
  if (block === "noLinks") return companiesWording.text("importEnrichmentChoice.mapALinkedinColumnTo");
  if (block === "tooMany") {
    return companiesWording.text("importEnrichmentChoice.filesWithMoreThanLinkedin", {
      autoEnrichLimit: offer.autoEnrichLimit,
    });
  }
  return companiesWording.text("importEnrichmentChoice.fillsEmptyFieldsOnlyWhat", {
    what: links.profiles > 0 && links.companies > 0 ? "both" : links.profiles > 0 ? "profiles" : "companies",
    profiles: links.profiles,
    companies: links.companies,
  });
}


/** The done step's line while an import's enrichment runs; the grid fills in behind the dialog as each lands. */
export function ImportEnrichmentProgressLine({
  projectId,
  queued,
}: {
  projectId: string;
  queued: ImportEnrichmentQueued;
}) {
  const progress = useQuery({
    queryKey: ["import-enrichment", projectId, queued.runId],
    queryFn: () => importApi.enrichmentProgress(projectId, queued.runId),
    refetchInterval: (query) => (query.state.data?.done ? false : PROGRESS_EVERY_MS),
  });

  if (progress.isError) {
    return (
      <p className="rounded-lg bg-u-accent-tint px-3 py-2 font-sans text-note text-u-accent">
        {`${queuedLine(queued)} ${companiesWording.text("importEnrichmentChoice.gridUpdates")}`}
      </p>
    );
  }
  const data = progress.data;
  return (
    <p className="flex items-center gap-2 rounded-lg bg-u-accent-tint px-3 py-2 font-sans text-note text-u-accent">
      {data && !data.done && <Spinner />}
      <span>{data?.done ? finishedLine(data) : runningLine(queued, data)}</span>
    </p>
  );
}

function queuedLine(queued: ImportEnrichmentQueued): string {
  return companiesWording.text("importEnrichmentChoice.enriching", {
    what: queued.peopleQueued > 0 && queued.companiesQueued > 0 ? "both" : queued.peopleQueued > 0 ? "people" : "companies",
    people: queued.peopleQueued,
    companies: queued.companiesQueued,
  });
}

function runningLine(queued: ImportEnrichmentQueued, progress: ImportEnrichmentProgress | undefined): string {
  return [
    queuedLine(queued),
    progress ? companiesWording.text("importEnrichmentChoice.lookedUp", { done: progress.total - progress.pending, total: progress.total }) : null,
    companiesWording.text("importEnrichmentChoice.gridUpdates"),
  ]
    .filter(Boolean)
    .join(" ");
}

function finishedLine(progress: ImportEnrichmentProgress): string {
  const enriched = progress.researched + progress.alreadyResearched;
  const parts = [companiesWording.text("importEnrichmentChoice.enrichedCount", { count: enriched })];
  if (progress.notFound > 0) parts.push(companiesWording.text("importEnrichmentChoice.notFoundNotFoundOnLinkedIn", { notFound: progress.notFound }));
  if (progress.overAllowance > 0) parts.push(companiesWording.text("importEnrichmentChoice.overAllowancePastThisMonthsLookups", {
    overAllowance: progress.overAllowance,
  }));
  const skipped = progress.refused + progress.unavailable + progress.failed;
  if (skipped > 0) parts.push(companiesWording.text("importEnrichmentChoice.skippedCount", { count: skipped }));
  return companiesWording.text("importEnrichmentChoice.enrichmentFinishedParts", { parts: parts.join(", ") });
}
