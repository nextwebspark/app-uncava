import { statusLabelOf } from "../../candidates/lib/pipelineStatus";
import type { ProjectActivityEntry } from "../api/types";
import { formatDate } from "../../../lib/datetime";
import { formatAgo, formatDaysAgo, formatJustNow, sentenceCase } from "../../../lib/language/format";
import { positionsWording } from "../wording";

/** One line of the side panel's Recent activity: a run of the same act by the same person, merged. */
export interface ActivityLine {
  key: string;
  actorName: string;
  actorUserId: string | null;
  actorAvatarUrl: string | null;
  sentence: ActivitySentence;
  occurredAt: string;
}

type ActivityKey = Parameters<typeof positionsWording.text>[0];

/** A line's sentence: its text, and what fills it besides the actor. */
export interface ActivitySentence {
  key: ActivityKey;
  values: Record<string, string | number>;
}

interface Phrase {
  /** Entries sharing a group key and an actor merge into one line. */
  group: string;
  count: number;
  key: ActivityKey;
  values: Record<string, string | number>;
}

/**
 * The feed as sentences. Consecutive entries by one person doing one thing collapse — forty
 * companies declined in a sitting read as one line, and a brief's per-section autosaves as one edit.
 * An entry type the panel has no words for is dropped rather than printed as its code.
 */
export function activityLines(entries: ProjectActivityEntry[]): ActivityLine[] {
  const lines: (ActivityLine & { phrase: Phrase })[] = [];
  for (const entry of entries) {
    const phrase = phraseOf(entry);
    if (!phrase) continue;
    const previous = lines.at(-1);
    if (previous && previous.actorUserId === entry.actorUserId && previous.phrase.group === phrase.group) {
      const merged = { ...previous.phrase, count: previous.phrase.count + phrase.count };
      previous.phrase = merged;
      previous.sentence = sentenceOf(merged, previous.sentence.values.named === "yes");
      continue;
    }
    const named = Boolean(entry.actorName?.trim());
    lines.push({
      key: String(entry.id),
      actorName: entry.actorName?.trim() || positionsWording.text("activity.someone"),
      actorUserId: entry.actorUserId,
      actorAvatarUrl: entry.actorAvatarUrl,
      sentence: sentenceOf(phrase, named),
      occurredAt: entry.occurredAt,
      phrase,
    });
  }
  return lines.map(({ phrase: _phrase, ...line }) => line);
}

function sentenceOf(phrase: Phrase, named: boolean): ActivitySentence {
  return { key: phrase.key, values: { ...phrase.values, count: phrase.count, named: named ? "yes" : "no" } };
}

/** Triage stages arrive both as wire tokens (`inUniverse`) and as enum names (`IN_UNIVERSE`). */
function triageStage(status: string | undefined): "universe" | "shortlisted" | "declined" | null {
  const folded = status?.toLowerCase().replace(/_/g, "");
  if (folded === "inuniverse") return "universe";
  if (folded === "shortlisted" || folded === "declined") return folded;
  return null;
}

const EXPORT_STAGES = new Set(["inUniverse", "shortlisted", "declined"]);

function phraseOf(entry: ProjectActivityEntry): Phrase | null {
  const { details } = entry;
  const fixed = (group: string, key: ActivityKey, values: Record<string, string | number> = {}): Phrase => ({ group, count: 1, key, values });

  switch (entry.type) {
    case "PROJECT_CREATED":
      return fixed(entry.type, "activity.createdThePosition");
    case "PROJECT_ARCHIVED":
      return fixed(entry.type, "activity.archivedThePosition");
    case "PROJECT_RESTORED":
      return fixed(entry.type, "activity.restoredThePosition");
    case "POSITION_UPDATED":
      return fixed(entry.type, "activity.updatedTheBrief");
    case "POSITION_TEMPLATE_APPLIED":
      return fixed(entry.type, "activity.draftedTheBrief");
    case "POSITION_PUBLISHED":
      return fixed(entry.type, "activity.publishedTheBrief");
    case "POSITION_DOCUMENT_ATTACHED":
      return fixed(entry.type, "activity.attachedTheDescription");
    case "STRATEGY_UPDATED":
      return fixed(entry.type, "activity.refinedTheFilter");
    case "STRATEGY_SEARCH_SAVED":
      return fixed(entry.type, "activity.savedSearches");
    case "TRIAGE_COMPANY_ADDED":
    case "TRIAGE_COMPANY_CAPTURED":
      return { group: "COMPANY:universe", count: 1, key: "activity.companiesStaged", values: { stage: "universe" } };
    case "TRIAGE_BULK_ADDED": {
      const stage = triageStage(details.status) ?? "universe";
      const added = Number(details.added) || 0;
      if (added === 0) return null;
      return { group: `COMPANY:${stage}`, count: added, key: "activity.companiesStaged", values: { stage } };
    }
    case "TRIAGE_COMPANY_MOVED": {
      const stage = triageStage(details.status);
      if (!stage) return null;
      if (stage === "universe") return { group: "COMPANY:restored", count: 1, key: "activity.companiesRestored", values: {} };
      return { group: `COMPANY:${stage}`, count: 1, key: "activity.companiesStaged", values: { stage } };
    }
    case "TRIAGE_COMPANY_REMOVED":
      return {
        group: entry.type,
        count: 1,
        key: "activity.companiesRemoved",
        values: { hasName: details.companyName ? "yes" : "no", name: details.companyName ?? "" },
      };
    case "CANDIDATE_ADDED":
      return { group: entry.type, count: 1, key: "activity.executivesMapped", values: {} };
    case "EXECUTIVE_SOURCING_REQUESTED":
      return fixed(entry.type, "activity.ranFindExecutives", { companies: Number(details.companies) || 0 });
    case "EXECUTIVE_SOURCING_COMPLETED": {
      // A search from before the panel filed its people itself; one since finds them for review.
      const filed = Number(details.filed) || 0;
      const suggested = Number(details.suggested) || 0;
      if (filed > 0) return fixed(entry.type, "activity.findExecutivesAdded", { filed });
      return suggested > 0
        ? fixed(entry.type, "activity.findExecutivesFoundPluralWho", { suggested })
        : fixed(entry.type, "activity.findExecutivesFoundNoOne");
    }
    case "EXECUTIVE_SOURCING_ADDED":
      return fixed(entry.type, "activity.addedWhatFindExecutivesFound", { added: Number(details.added) || 0 });
    case "CANDIDATE_UPDATED": {
      if (!details.status) return null;
      const label = details.statusLabel || statusLabelOf(details.status);
      return { group: `${entry.type}:${details.status}`, count: 1, key: "activity.executivesMarked", values: { label } };
    }
    case "CANDIDATE_REMOVED":
      return {
        group: entry.type,
        count: 1,
        key: "activity.executivesRemoved",
        values: { hasName: details.fullName ? "yes" : "no", name: details.fullName ?? "" },
      };
    case "SPREADSHEET_IMPORTED": {
      // The server sends both counts as strings, "0" included, and a sent zero is still said.
      const hasCompanies = Boolean(details.companiesCreated);
      const hasExecutives = Boolean(details.candidatesCreated);
      const companies = Number(details.companiesCreated) || 0;
      const executives = Number(details.candidatesCreated) || 0;
      return fixed(`${entry.type}:${entry.id}`, "activity.importedSpreadsheet", {
        hasFile: details.fileName ? "yes" : "no",
        file: details.fileName ?? "",
        what: hasCompanies && hasExecutives ? "both" : hasCompanies ? "companies" : hasExecutives ? "executives" : "none",
        companies,
        executives,
      });
    }
    case "COMPANIES_EXPORTED":
      return fixed(`${entry.type}:${details.stage ?? ""}`, "activity.exportedCompanies", {
        stage: details.stage && EXPORT_STAGES.has(details.stage) ? details.stage : "none",
      });
    default:
      return null;
  }
}

/** "just now" · "12 minutes ago" · "3 hours ago" · "Yesterday" · "4 days ago" · then the date. */
export function formatActivityTime(isoInstant: string, now: Date = new Date()): string {
  const at = new Date(isoInstant);
  const elapsedMs = now.getTime() - at.getTime();
  if (Number.isNaN(elapsedMs)) return "—";

  const minutes = Math.floor(elapsedMs / 60_000);
  if (minutes < 1) return formatJustNow("just now");
  if (minutes < 60) return formatAgo(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return formatAgo(hours, "hour");
  const days = Math.floor(hours / 24);
  if (days === 1) return sentenceCase(formatDaysAgo(1));
  if (days < 7) return formatAgo(days, "day");
  return formatDate(at);
}
