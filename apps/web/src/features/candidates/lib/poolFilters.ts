import type { Dispatch, SetStateAction } from "react";
import type { DataGridColumnFilter } from "../../../lib/gridFilters";
import { CANDIDATE_SENIORITIES, CANDIDATE_SOURCE_STYLES } from "./candidateVocabulary";
import { CONSENT_FILTER_OPTIONS } from "./consentChoice";
import { liveStages, liveStatuses, offeredStatusLabel } from "./pipelineStatus";
import type { Project } from "../../projects/api/types";
import type { Member, PipelineCatalog } from "../../workspace/api/types";
import type {
  CandidateSource,
  CandidateTag,
  PoolConsentFilter,
  PoolContactFilter,
  PoolExperienceBand,
  PoolFilters,
  PoolPresence,
  PoolRecencyBand,
  PoolView,
} from "../api/types";
import { candidatesWording } from "../wording";
import { seniorityText } from "../../../lib/seniority";

/** The Candidates page with nothing narrowed: everyone, newest activity first. */
export const NO_POOL_FILTERS: PoolFilters = {
  q: "",
  view: "all",
  name: "",
  title: "",
  company: "",
  tagIds: [],
  positions: [],
  statuses: [],
  pipelineStages: [],
  owners: [],
  countries: [],
  linkedin: [],
  contacts: [],
  experience: [],
  activity: [],
  seniorities: [],
  sources: [],
  added: [],
  doNotContact: [],
  consent: [],
  sort: "activity",
  direction: "desc",
};

/** The column filters typed rather than ticked, held apart so a keystroke waits for the debounce. */
export type PoolTextFilters = Pick<PoolFilters, "name" | "title" | "company">;

export const NOBODY = "nobody";
export const NO_SENIORITY = "none";
const STAGE_PREFIX = "stage:";

type Option<T extends string = string> = { value: T; label: string; indent?: boolean };

const PRESENCE: Option<PoolPresence>[] = [
  { value: "yes", get label() { return candidatesWording.text("poolFilters.yes"); } },
  { value: "no", get label() { return candidatesWording.text("poolFilters.no"); } },
];

const CONSENT: Option<PoolConsentFilter>[] = CONSENT_FILTER_OPTIONS.map((option) => ({
  value: option.value,
  get label() { return option.label; },
}));

const LINKEDIN: Option<PoolPresence>[] = [
  { value: "yes", get label() { return candidatesWording.text("poolFilters.hasALinkedInProfile"); } },
  { value: "no", get label() { return candidatesWording.text("poolFilters.noLinkedInProfile"); } },
];

const CONTACTS: Option<PoolContactFilter>[] = [
  { value: "email", get label() { return candidatesWording.text("poolFilters.emailOnFile"); } },
  { value: "phone", get label() { return candidatesWording.text("poolFilters.phoneOnFile"); } },
  { value: "none", get label() { return candidatesWording.text("poolFilters.neitherOnFile"); } },
];

const EXPERIENCE: Option<PoolExperienceBand>[] = [
  { value: "lt5", get label() { return candidatesWording.text("poolFilters.under5Yrs"); } },
  { value: "5to10", get label() { return candidatesWording.text("poolFilters.fiveToTenYears"); } },
  { value: "10to15", get label() { return candidatesWording.text("poolFilters.tenToFifteenYears"); } },
  { value: "15to20", get label() { return candidatesWording.text("poolFilters.fifteenToTwentyYears"); } },
  { value: "20plus", get label() { return candidatesWording.text("poolFilters.overTwentyYears"); } },
  { value: "unknown", get label() { return candidatesWording.text("common.notRecorded"); } },
];

const ADDED: Option<PoolRecencyBand>[] = [
  { value: "week", get label() { return candidatesWording.text("poolFilters.pastWeek"); } },
  { value: "month", get label() { return candidatesWording.text("poolFilters.pastMonth"); } },
  { value: "quarter", get label() { return candidatesWording.text("poolFilters.past3Months"); } },
  { value: "older", get label() { return candidatesWording.text("poolFilters.over3MonthsAgo"); } },
];

const ACTIVITY: Option<PoolRecencyBand>[] = [...ADDED, {
  value: "never",
  get label() { return candidatesWording.text("poolFilters.nothingRecorded"); },
}];

const VIEWS: Option<Exclude<PoolView, "all">>[] = [
  { value: "mine", get label() { return candidatesWording.text("poolFilters.ownedByMe"); } },
  { value: "active", get label() { return candidatesWording.text("poolFilters.inAnActivePosition"); } },
  { value: "unplaced", get label() { return candidatesWording.text("poolFilters.notInAPosition"); } },
  { value: "not_notified", get label() { return candidatesWording.text("poolFilters.notNotified"); } },
  { value: "notice_outdated", get label() { return candidatesWording.text("poolFilters.onAnOlderNotice"); } },
];

/** Held over a month and never told the firm holds their data (#923); only where the people controls are offered. */
const PRIVACY_VIEWS: readonly PoolView[] = ["not_notified", "notice_outdated"];

export interface PoolFilterSources {
  tags: CandidateTag[];
  staff: Member[];
  positions: Project[];
  countries: string[];
  catalog: PipelineCatalog;
  showsPrivacyViews: boolean;
  /** The Consent filter, only while the workspace tracks consent (V280). */
  showsConsent: boolean;
}

/**
 * The Candidates grid's column filters, keyed by column id — each column's header menu edits its own, and the
 * toolbar's Filter button lists them. The typed ones edit `text`, which reaches `filters` after the debounce.
 *
 * <p>Every change is an updater, never a spread of the `filters` this render holds: Clear all calls each
 * filter's `onChange` in one tick, and spreading a stale object would put back every filter but the last.
 */
export function poolColumnFilters(
  filters: PoolFilters,
  onChange: Dispatch<SetStateAction<PoolFilters>>,
  text: PoolTextFilters,
  onTextChange: Dispatch<SetStateAction<PoolTextFilters>>,
  sources: PoolFilterSources,
): Record<string, DataGridColumnFilter> {
  const typed = (key: keyof PoolTextFilters, label: string): DataGridColumnFilter => ({
    label,
    value: text[key],
    onChange: (value) => onTextChange((current) => ({ ...current, [key]: value })),
    "aria-label": candidatesWording.text("poolFilters.filterByLabel", { label }),
  });
  function ticked<K extends keyof PoolFilters>(
    key: K,
    label: string,
    options: Option[],
  ): DataGridColumnFilter {
    return {
      kind: "check",
      label,
      options,
      selected: filters[key] as string[],
      onChange: (selected) => onChange((current) => ({ ...current, [key]: selected })),
      "aria-label": candidatesWording.text("poolFilters.filterByLabel", { label }),
    };
  }

  return {
    name: typed("name", candidatesWording.text("poolFilters.person")),
    links: ticked("linkedin", "LinkedIn", LINKEDIN),
    title: typed("title", candidatesWording.text("poolFilters.title")),
    company: typed("company", candidatesWording.text("poolFilters.company")),
    location: ticked(
      "countries",
      candidatesWording.text("poolFilters.country"),
      withSelected(
        sources.countries.map((country) => ({ value: country, label: country })),
        filters.countries,
      ),
    ),
    experience: ticked("experience", candidatesWording.text("poolFilters.experience"), EXPERIENCE),
    seniority: ticked("seniorities", candidatesWording.text("poolFilters.seniority"), [
      ...CANDIDATE_SENIORITIES.map((tier) => ({ value: tier, label: seniorityText(tier) })),
      { value: NO_SENIORITY, label: candidatesWording.text("common.notRecorded") },
    ]),
    contact: ticked("contacts", candidatesWording.text("poolFilters.contact"), CONTACTS),
    positions: ticked(
      "positions",
      candidatesWording.text("poolFilters.positions"),
      sources.positions.map((position) => ({ value: position.id, label: position.positionTitle })),
    ),
    status: statusFilter(filters, onChange, sources.catalog),
    tags: ticked(
      "tagIds",
      candidatesWording.text("poolFilters.tags"),
      sources.tags.map((tag) => ({ value: tag.id, label: tag.retired ? candidatesWording.text("poolFilters.labelRetired", { label: tag.label }) : tag.label })),
    ),
    owner: ticked("owners", candidatesWording.text("poolFilters.owner"), [
      { value: NOBODY, label: candidatesWording.text("poolFilters.nobody") },
      ...sources.staff.map((member) => ({ value: member.userId, label: member.fullName })),
    ]),
    source: ticked(
      "sources",
      candidatesWording.text("poolFilters.source"),
      (Object.keys(CANDIDATE_SOURCE_STYLES) as CandidateSource[]).map((source) => ({
        value: source,
        label: CANDIDATE_SOURCE_STYLES[source].label,
      })),
    ),
    added: ticked("added", candidatesWording.text("poolFilters.added"), ADDED),
    doNotContact: ticked("doNotContact", candidatesWording.text("common.doNotContact"), PRESENCE),
    ...(sources.showsConsent ? { consent: ticked("consent", candidatesWording.text("poolFilters.consent"), CONSENT) } : {}),
    activity: ticked("activity", candidatesWording.text("common.lastActivity"), ACTIVITY),
    view: viewFilter(filters, onChange, sources),
  };
}

/**
 * The Show filter's ticks, read as the one view the server answers: the newest tick wins, unticking the view in force
 * shows everyone. `ticked` is the list the check filter hands back after one tick or untick.
 */
export function pickedView(ticked: readonly string[], current: PoolView): PoolView {
  const added = VIEWS.find((option) => option.value !== current && ticked.includes(option.value));
  if (added) return added.value;
  return ticked.includes(current) ? current : "all";
}

/** No column carries the view; the Filter button does. */
function viewFilter(
  filters: PoolFilters,
  onChange: Dispatch<SetStateAction<PoolFilters>>,
  sources: PoolFilterSources,
): DataGridColumnFilter {
  return {
    kind: "check",
    label: candidatesWording.text("poolFilters.show"),
    options: VIEWS.filter((option) => sources.showsPrivacyViews || !PRIVACY_VIEWS.includes(option.value)),
    selected: filters.view === "all" ? [] : [filters.view],
    onChange: (selected) => onChange((current) => ({ ...current, view: pickedView(selected, current.view) })),
    "aria-label": candidatesWording.text("poolFilters.filterByWhoToShow"),
  };
}

/**
 * Stage and status as one list, as In universe's Status column offers them: "All {stage}" and each of its
 * statuses beneath. A ticked stage is every status under it; the server reads either from any position.
 */
function statusFilter(
  filters: PoolFilters,
  onChange: Dispatch<SetStateAction<PoolFilters>>,
  catalog: PipelineCatalog,
): DataGridColumnFilter {
  const options: Option[] = [];
  for (const stage of liveStages(catalog)) {
    options.push({ value: STAGE_PREFIX + stage.key, label: candidatesWording.text("poolFilters.allLabel", { label: stage.label }) });
    for (const status of liveStatuses(stage)) {
      options.push({ value: status.key, label: offeredStatusLabel(stage, status), indent: true });
    }
  }
  return {
    kind: "check",
    label: candidatesWording.text("poolFilters.status"),
    options,
    selected: [...filters.pipelineStages.map((key) => STAGE_PREFIX + key), ...filters.statuses],
    onChange: (selected) =>
      onChange((current) => ({
        ...current,
        pipelineStages: selected.filter((value) => value.startsWith(STAGE_PREFIX)).map((value) => value.slice(STAGE_PREFIX.length)),
        statuses: selected.filter((value) => !value.startsWith(STAGE_PREFIX)),
      })),
    "aria-label": candidatesWording.text("poolFilters.filterByStatus"),
  };
}

/** A ticked value the list no longer offers stays listed, so it can still be unticked. */
function withSelected(options: Option[], selected: readonly string[]): Option[] {
  const missing = selected.filter((value) => !options.some((option) => option.value === value));
  return [...options, ...missing.map((value) => ({ value, label: value }))];
}
