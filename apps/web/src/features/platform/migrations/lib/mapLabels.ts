import type { MappingAnswer, MappingKind, MappingRow, MigrationMapping } from "../api/types";
import { mapWording } from "../wording";
import { formatCount } from "./migrationLabels";

export type MapTab = "fields" | "stages" | "people" | "tags";

export const MAP_TABS: readonly { key: MapTab; label: string }[] = [
  { key: "fields", label: "Fields" },
  { key: "stages", label: "Stages" },
  { key: "people", label: "People" },
  { key: "tags", label: "Tags" },
];

/** Where a person's leftover field can come in (`FieldTarget`). A person custom field has no home yet (F11). */
export const fieldOptions = (): readonly { value: string; label: string }[] => [
  { value: "HEADLINE", label: "Headline" },
  { value: "TITLE", label: "Title" },
  { value: "COMPANY", label: "Company" },
  { value: "EMAIL", label: "Email" },
  { value: "PHONE", label: "Phone" },
  { value: "LINKEDIN", label: "LinkedIn" },
  { value: "LOCATION", label: "Location" },
  { value: "SUMMARY", label: "Summary" },
  { value: "KEEP", label: mapWording.text("keepInRecord") },
];

export const UNSET = "";
export const UNSET_LABEL = "Choose…";

export function rowsOf(mapping: MigrationMapping, tab: MapTab): MappingRow[] {
  return mapping[tab];
}

/** A tab's count, or what is still to map on it. */
export function tabCount(rows: MappingRow[]): { text: string; isLeft: boolean } {
  const left = rows.filter((row) => row.left).length;
  return left > 0 ? { text: `${left} to map`, isLeft: true } : { text: String(rows.length), isLeft: false };
}

function leftOf(mapping: MigrationMapping): number {
  return MAP_TABS.flatMap((tab) => mapping[tab.key]).filter((row) => row.left).length;
}

export function progressLabel(mapping: MigrationMapping): string {
  const total = MAP_TABS.reduce((sum, tab) => sum + mapping[tab.key].length, 0);
  const left = leftOf(mapping);
  return `Mapped ${total - left} of ${total}${left > 0 ? ` · ${left} left` : ""}`;
}

export function dryRunTitle(mapping: MigrationMapping): string {
  return mapWording.text(leftOf(mapping) > 0 ? "mapFirst" : "dryRunLater");
}

/** Under the Fields tab: what becomes of a field kept out, and how many past the first 200 are not listed. */
export function fieldsFootnote(mapping: MigrationMapping): string {
  const footnote = mapWording.text("fieldsFootnote");
  if (mapping.fieldsNotShown === 0) return footnote;
  const notShown = mapping.fieldsNotShown === 1 ? mapWording.text("oneFieldNotShown")
    : mapWording.text("fieldsNotShown", { count: formatCount(mapping.fieldsNotShown) });
  return `${footnote} ${notShown}`;
}

/** "41,208 notes · 3,104 tasks", leaving out what a user has none of. */
export function recordsLabel(row: MappingRow): string {
  const parts: string[] = [];
  if (row.count > 0) parts.push(`${formatCount(row.count)} ${row.count === 1 ? "note" : "notes"}`);
  if (row.taskCount > 0) parts.push(`${formatCount(row.taskCount)} ${row.taskCount === 1 ? "task" : "tasks"}`);
  return parts.length > 0 ? parts.join(" · ") : "—";
}

/** A user's and a tag's choice is a target and its detail; one select carries both. */
export function choiceValue(row: MappingRow): string {
  return row.target ? `${row.target}|${row.targetDetail ?? ""}` : UNSET;
}

/** Split at the first bar only: a target never holds one, a tag's label might. */
export function choiceOf(value: string): { target: string; targetDetail: string | null } {
  const bar = value.indexOf("|");
  const target = bar < 0 ? value : value.slice(0, bar);
  const detail = bar < 0 ? "" : value.slice(bar + 1);
  return { target, targetDetail: detail === "" ? null : detail };
}

/** One row given a new answer, whole from the server or only the choice while it saves; every other row is left alone. */
export function withAnswer(mapping: MigrationMapping, kind: MappingKind, sourceKey: string,
  answer: Partial<MappingAnswer>): MigrationMapping {
  const tab = TAB_OF_KIND[kind];
  return { ...mapping, [tab]: mapping[tab].map((row) => (row.sourceKey === sourceKey ? { ...row, ...answer } : row)) };
}

const TAB_OF_KIND: Record<MappingKind, MapTab> = { FIELD: "fields", STATUS: "stages", USER: "people", TAG: "tags" };
