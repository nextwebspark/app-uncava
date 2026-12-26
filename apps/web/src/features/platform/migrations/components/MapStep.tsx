import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Children, useRef, useState, type ReactNode } from "react";
import { Button, FormError, LinesSkeleton, Select } from "../../../../components/ui";
import { cn } from "../../../../lib/cn";
import { messageFor } from "../../../../lib/errorCodes";
import * as migrationApi from "../api/migrationApi";
import type { MappingChoice, MappingRow, Migration, MigrationMapping } from "../api/types";
import {
  choiceOf,
  choiceValue,
  dryRunTitle,
  fieldOptions,
  fieldsFootnote,
  MAP_TABS,
  type MapTab,
  progressLabel,
  recordsLabel,
  rowsOf,
  tabCount,
  UNSET,
  UNSET_LABEL,
  withAnswer,
} from "../lib/mapLabels";
import { formatCount, sourceLabel } from "../lib/migrationLabels";
import { mapWording } from "../wording";

const FIELD_GRID = "grid min-w-[560px] grid-cols-[minmax(240px,1.4fr)_minmax(200px,1fr)] items-center gap-3 px-4";
const STAGE_GRID =
  "grid min-w-[680px] grid-cols-[minmax(170px,1.2fr)_90px_minmax(170px,1fr)_minmax(170px,1fr)] items-center gap-3 px-4";
const PEOPLE_GRID =
  "grid min-w-[640px] grid-cols-[minmax(220px,1.4fr)_minmax(170px,1fr)_minmax(200px,1fr)] items-center gap-3 px-4";
const TAG_GRID = "grid min-w-[560px] grid-cols-[minmax(170px,1.2fr)_90px_minmax(200px,1fr)] items-center gap-3 px-4";

/**
 * Map (`PlatformMigrations.dc.html`, `map`): every source status, user, tag and field gets an answer, each saved as it
 * is chosen. A status or a user with none holds back the dry run.
 */
export function MapStep({ migration }: { migration: Migration }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<MapTab>("fields");
  const [refusals, setRefusals] = useState<Record<string, string>>({});
  const key = migrationApi.MIGRATION_MAPPING_KEY(migration.id);
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => migrationApi.getMapping(migration.id, signal) });
  // Each choice is shown at once and saved behind it, one at a time and in order. Its answer is its own row's, and is
  // passed over when that row has been answered again since; one refused is put right by a read once all have settled.
  const latestChoice = useRef<Record<string, number>>({});
  const needsRead = useRef(false);
  const saving = ["save-mapping", migration.id];
  const decide = useMutation({
    mutationKey: saving,
    scope: { id: saving.join(":") },
    mutationFn: ({ choice }: { choice: MappingChoice; sequence: number }) =>
      migrationApi.decideMapping(migration.id, choice),
    onMutate: async ({ choice }) => {
      // A read already on its way would put the answer from before this choice back on the screen.
      if (queryClient.isFetching({ queryKey: key }) > 0) {
        needsRead.current = true;
        await queryClient.cancelQueries({ queryKey: key });
      }
      queryClient.setQueryData<MigrationMapping>(key, (held) => held && withAnswer(held, choice.kind, choice.sourceKey,
        { target: choice.target, targetDetail: choice.targetDetail ?? null }));
    },
    onSuccess: (answer, { choice, sequence }) => {
      if (sequence !== latestChoice.current[choiceKey(choice)]) return;
      queryClient.setQueryData<MigrationMapping>(key, (held) =>
        held && withAnswer(held, choice.kind, choice.sourceKey, answer));
      setRefusals((held) => without(held, choiceKey(choice)));
    },
    onError: (error, { choice }) => {
      needsRead.current = true;
      setRefusals((held) => ({ ...held, [choiceKey(choice)]: messageFor(error) }));
    },
    onSettled: () => {
      if (needsRead.current && queryClient.isMutating({ mutationKey: saving }) === 1) {
        needsRead.current = false;
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });

  if (query.isPending) return <LinesSkeleton lines={6} />;
  if (query.isError) return <FormError message={messageFor(query.error)} />;
  const mapping = query.data;
  const source = sourceLabel(migration.source);
  const choose = (choice: MappingChoice) => {
    const sequence = (latestChoice.current[choiceKey(choice)] ?? 0) + 1;
    latestChoice.current[choiceKey(choice)] = sequence;
    decide.mutate({ choice, sequence });
  };
  const refusalOf = (kind: MappingChoice["kind"], row: MappingRow) => refusals[`${kind}:${row.sourceKey}`];

  return (
    <div>
      <div className="mb-3.5 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Mapping" className="flex gap-1 rounded-lg bg-u-sunken p-1">
          {MAP_TABS.map((option) => {
            const count = tabCount(rowsOf(mapping, option.key));
            const isOpen = option.key === tab;
            return (
              <button
                key={option.key}
                id={`map-tab-${option.key}`}
                type="button"
                role="tab"
                aria-selected={isOpen}
                aria-controls="map-panel"
                onClick={() => setTab(option.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-note font-medium",
                  isOpen ? "bg-u-surface text-u-text shadow-[0_0_0_1px_var(--u-border-strong)]" : "text-u-text2",
                )}
              >
                {option.label}{" "}
                <span className={cn("text-xs", count.isLeft ? "font-mono font-semibold text-u-offlimits" : "text-u-text3")}>
                  {count.text}
                </span>
              </button>
            );
          })}
        </div>
        <span className="flex-1 text-xs text-u-text3">{progressLabel(mapping)}</span>
        <span title={dryRunTitle(mapping)}>
          <Button size="sm" disabled>
            {mapWording.text("startDryRun")}
          </Button>
        </span>
      </div>

      <div role="tabpanel" id="map-panel" aria-labelledby={`map-tab-${tab}`}>
      {tab === "fields" && (
        <MapTable label="Fields" grid={FIELD_GRID} headings={[`Field in ${source}`, "Comes in as"]}
          footnote={fieldsFootnote(mapping)}>
          {mapping.fields.map((row) => (
            <MapRow key={row.sourceKey} grid={FIELD_GRID} refusal={refusalOf("FIELD", row)}>
              <div className="min-w-0">
                <div className="truncate font-mono text-note text-u-text">{row.label}</div>
                <div className="truncate text-xs text-u-text3">{row.samples.join(" · ") || "—"}</div>
              </div>
              <Select aria-label={row.label} density="compact" value={row.target ?? "KEEP"}
                onChange={(event) => choose({ kind: "FIELD", sourceKey: row.sourceKey, target: event.target.value })}>
                {fieldOptions().map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </Select>
            </MapRow>
          ))}
        </MapTable>
      )}

      {tab === "stages" && (
        <MapTable label="Stages" grid={STAGE_GRID}
          headings={[`Status in ${source}`, "Candidates", "Uncava stage", "Reason for leaving"]}
          footnote={mapWording.text("stagesFootnote")}>
          {mapping.stages.map((row) => (
            <StageRow key={row.sourceKey} row={row} mapping={mapping} refusal={refusalOf("STATUS", row)}
              onChoose={choose} />
          ))}
        </MapTable>
      )}

      {tab === "people" && (
        <MapTable label="People" grid={PEOPLE_GRID} headings={[`User in ${source}`, "Their records", "In Uncava"]}
          footnote={mapWording.text("peopleFootnote")}>
          {mapping.people.map((row) => (
            <MapRow key={row.sourceKey} grid={PEOPLE_GRID} refusal={refusalOf("USER", row)}>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-body font-medium text-u-text">{row.label}</span>
                  {row.matchedByEmail && (
                    <span className="flex-none rounded-full bg-u-direct-tint px-2 py-0.5 type-tag text-u-direct">
                      Matched by email
                    </span>
                  )}
                </div>
                <div className="truncate font-mono text-xs text-u-text3">{row.email ?? "—"}</div>
              </div>
              <span className="text-note text-u-text2">{recordsLabel(row)}</span>
              <Select aria-label={`${row.label} in Uncava`} density="compact" invalid={row.left}
                value={offered(row, peopleValues(mapping))}
                onChange={(event) => choose({ kind: "USER", sourceKey: row.sourceKey, ...choiceOf(event.target.value) })}>
                {offered(row, peopleValues(mapping)) === UNSET && <option value={UNSET}>{UNSET_LABEL}</option>}
                {mapping.memberOptions.map((member) => (
                  <option key={member.userId} value={`MEMBER|${member.userId}`}>{member.name} · member</option>
                ))}
                <option value="FORMER_COLLEAGUE|">Former colleague</option>
                <option value="UNNAMED|">Leave unnamed</option>
              </Select>
            </MapRow>
          ))}
        </MapTable>
      )}

      {tab === "tags" && (
        <MapTable label="Tags" grid={TAG_GRID} headings={[`Category in ${source}`, "People", "Candidate tag"]}>
          {mapping.tags.map((row) => (
            <MapRow key={row.sourceKey} grid={TAG_GRID} refusal={refusalOf("TAG", row)}>
              <span className="truncate text-body text-u-text">{row.label}</span>
              <span className="text-note text-u-text2">{formatCount(row.count)}</span>
              <Select aria-label={`Tag for ${row.label}`} density="compact" invalid={row.left}
                value={offered(row, tagValues(mapping))}
                onChange={(event) => choose({ kind: "TAG", sourceKey: row.sourceKey, ...choiceOf(event.target.value) })}>
                {offered(row, tagValues(mapping)) === UNSET && <option value={UNSET}>{UNSET_LABEL}</option>}
                {mapping.tagOptions.map((label) => (
                  <option key={label} value={`EXISTING|${label}`}>{label}</option>
                ))}
                <option value="NEW|">New tag</option>
                <option value="SKIP|">{mapWording.text("skipTag")}</option>
              </Select>
            </MapRow>
          ))}
        </MapTable>
      )}
      </div>
    </div>
  );
}

/** The held choice if the firm still offers it; otherwise nothing, so the select says Choose… rather than another. */
function offered(row: MappingRow, values: Set<string>): string {
  const value = choiceValue(row);
  return values.has(value) ? value : UNSET;
}

function peopleValues(mapping: MigrationMapping): Set<string> {
  return new Set([...mapping.memberOptions.map((member) => `MEMBER|${member.userId}`), "FORMER_COLLEAGUE|", "UNNAMED|"]);
}

function tagValues(mapping: MigrationMapping): Set<string> {
  return new Set([...mapping.tagOptions.map((label) => `EXISTING|${label}`), "NEW|", "SKIP|"]);
}

function StageRow({ row, mapping, refusal, onChoose }: {
  row: MappingRow;
  mapping: MigrationMapping;
  refusal: string | undefined;
  onChoose: (choice: MappingChoice) => void;
}) {
  const status = mapping.stageOptions.flatMap((stage) => stage.statuses).find((option) => option.key === row.target);
  const reasons = status?.reasons ?? [];
  const reason = reasons.find((option) => option.key === row.targetDetail);
  return (
    <MapRow grid={STAGE_GRID} refusal={refusal}>
      <span className="truncate text-body text-u-text">{row.label}</span>
      <span className="text-note text-u-text2">{formatCount(row.count)}</span>
      <Select aria-label={`Stage for ${row.label}`} density="compact" invalid={row.target === null || !status}
        value={status ? status.key : UNSET}
        onChange={(event) => onChoose({ kind: "STATUS", sourceKey: row.sourceKey, target: event.target.value })}>
        {!status && <option value={UNSET}>{UNSET_LABEL}</option>}
        {mapping.stageOptions.map((stage) => (
          <optgroup key={stage.key} label={stage.label}>
            {stage.statuses.map((option) => (
              <option key={option.key} value={option.key}>{option.label}</option>
            ))}
          </optgroup>
        ))}
      </Select>
      {reasons.length > 0 && status ? (
        <Select aria-label={`Reason for ${row.label}`} density="compact" invalid={!reason}
          value={reason ? reason.key : UNSET}
          onChange={(event) => onChoose({ kind: "STATUS", sourceKey: row.sourceKey, target: status.key,
            targetDetail: event.target.value })}>
          {!reason && <option value={UNSET}>{UNSET_LABEL}</option>}
          {reasons.map((reason) => (
            <option key={reason.key} value={reason.key}>{reason.label}</option>
          ))}
        </Select>
      ) : (
        <span className="text-note text-u-text3">—</span>
      )}
    </MapRow>
  );
}

function MapTable({ label, grid, headings, footnote, children }: {
  label: string;
  grid: string;
  headings: string[];
  footnote?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="overflow-hidden rounded-lg border border-u-border-strong bg-u-surface">
        <div role="table" aria-label={label} className="overflow-x-auto">
          <div role="row" className={cn(grid, "border-b border-u-border-strong bg-u-sunken py-2.5")}>
            {headings.map((heading) => (
              <span key={heading} role="columnheader" className="type-micro-label font-mono text-u-text3">
                {heading}
              </span>
            ))}
          </div>
          {children}
        </div>
      </div>
      {footnote && <span className="font-mono text-xs text-u-text3">{footnote}</span>}
    </div>
  );
}

function MapRow({ grid, refusal, children }: { grid: string; refusal: string | undefined; children: ReactNode }) {
  return (
    <div role="row" className="border-b border-u-border py-2.5 last:border-b-0">
      <div className={grid}>
        {Children.map(children, (cell) => (cell === null || cell === false ? null : (
          <div role="cell" className="min-w-0">{cell}</div>
        )))}
      </div>
      {refusal && <div role="alert" className="px-4 pt-1.5 text-xs text-u-offlimits">{refusal}</div>}
    </div>
  );
}

function choiceKey(choice: MappingChoice): string {
  return `${choice.kind}:${choice.sourceKey}`;
}

function without(held: Record<string, string>, key: string): Record<string, string> {
  const rest = { ...held };
  delete rest[key];
  return rest;
}
