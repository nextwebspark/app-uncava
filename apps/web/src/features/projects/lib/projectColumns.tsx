import {
  createColumnHelper,
  tableFeatures,
  type ColumnPinningState,
  type ColumnVisibilityState,
} from "@tanstack/react-table";
import { Link } from "react-router-dom";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { ArchivedPill, Avatar, HealthInline, StagePill } from "../../../components/ui";
import {
  LOCAL_ROW_MODELS,
  DATA_GRID_FEATURES,
  DataGridCell,
  type DataGridColumnLayout,
} from "../../../components/ui/DataGrid";
import { TruncatedText } from "../../../components/ui/TruncatedText";
import { compareDate, compareNumber, compareText } from "../../../lib/gridSortFns";
import { formatDate } from "../../../lib/format";
import type { Project, TeamMember } from "../api/types";
import { isArchived, STAGE_ORDER } from "./filtering";
import { deadlineOf } from "./timeline";
import { usePositionsOriginState } from "./positionsOrigin";
import { positionsWording } from "../wording";

/**
 * The mandate list holds every project the firm has — tens of rows, in one query — so unlike the
 * market grids it sorts and pages them itself.
 */
export const projectTableFeatures = tableFeatures({
  ...DATA_GRID_FEATURES,
  ...LOCAL_ROW_MODELS,
  columnMeta: {} as DataGridColumnLayout,
});

const helper = createColumnHelper<typeof projectTableFeatures, Project>();

/**
 * Each column's id is the token {@link PROJECT_SORT_FIELDS} allowlists and `useGridSort` remembers,
 * so a stored preference can only ever name a column that still exists.
 */
export const projectColumnsOf = () =>
  helper.columns([
  helper.accessor("positionTitle", {
    id: "position",
    header: positionsWording.text("common.position"),
    enableHiding: false,
    meta: { share: 30, min: 220 },
    sortFn: (a, b) => compareText(a.original.positionTitle, b.original.positionTitle),
    cell: (info) => (
      <span className="block min-w-0">
        <TruncatedText
          value={info.getValue()}
          className="font-sans text-[13px] font-semibold text-u-text"
        />
        <TruncatedText
          value={positionsWording.text("projectColumns.leadLine", { named: leadOf(info.row.original.team) ? "yes" : "no", name: leadOf(info.row.original.team)?.fullName ?? "" })}
          className="mt-0.5 block font-mono text-[11px] text-u-text3"
        />
      </span>
    ),
  }),

  helper.accessor("stage", {
    id: "stage",
    header: positionsWording.text("common.stage"),
    // "Outreach live" is the widest pill, and a pill that crossed the gap would sit in Health.
    meta: { share: 0, min: 148 },
    // The stages are a sequence, not an alphabet: Brief comes before Universe, not after Outreach.
    sortFn: (a, b) =>
      compareNumber(STAGE_ORDER.indexOf(a.original.stage), STAGE_ORDER.indexOf(b.original.stage)),
    cell: (info) => (isArchived(info.row.original) ? <ArchivedPill /> : <StagePill stage={info.getValue()} />),
  }),

  helper.accessor("health", {
    id: "health",
    header: positionsWording.text("common.health"),
    enableSorting: false,
    meta: { share: 0, min: 92 },
    cell: (info) => (isArchived(info.row.original) ? null : <HealthInline health={info.getValue()} />),
  }),

  helper.display({
    id: "team",
    header: positionsWording.text("common.team"),
    enableSorting: false,
    meta: { share: 0, min: 116 },
    cell: (info) => <TeamStack team={info.row.original.team} />,
  }),

  helper.accessor(deadlineOf, {
    id: "target",
    header: positionsWording.text("common.target"),
    meta: { share: 0, min: 104 },
    sortFn: (a, b) => compareDate(deadlineOf(a.original), deadlineOf(b.original)),
    cell: (info) => <DataGridCell value={formatDate(info.getValue())} />,
  }),

  helper.display({
    id: "pipeline",
    header: positionsWording.text("common.pipeline"),
    enableSorting: false,
    meta: { share: 0, min: 132 },
    cell: (info) => {
      const project = info.row.original;
      return (
        <span className="whitespace-nowrap font-mono text-xs text-u-text2">
          {positionsWording.rich("common.bCompaniesBCosB2", { companies: project.companies, candidates: project.candidates }, {
            b: (chunks) => <b className="font-semibold text-u-text">{chunks}</b>,
            b2: (chunks) => <b className="font-semibold text-u-text">{chunks}</b>,
          })}
        </span>
      );
    },
  }),

  helper.display({
    id: "open",
    header: "",
    enableSorting: false,
    enableHiding: false,
    meta: { share: 0, min: 96 },
    cell: (info) => <OpenProjectLink project={info.row.original} />,
  }),
]);

export const PROJECT_SORT_FIELDS = ["position", "stage", "target"] as const;

export type ProjectSortField = (typeof PROJECT_SORT_FIELDS)[number];

export const PROJECT_COLUMN_VISIBILITY: ColumnVisibilityState = {};

/** The business unit lives on the group header, so the position is what travels with a scrolled row. */
export const PROJECT_COLUMN_PINNING: ColumnPinningState = { start: ["position"], end: [] };

export function TeamStack({ team }: { team: TeamMember[] }) {
  return (
    <span className="flex">
      {team.map((seat, index) => (
        <Avatar
          key={seat.memberId}
          id={seat.memberId}
          name={seat.fullName}
          src={seat.avatarUrl}
          size="sm"
          className={`border-2 border-u-surface ${index > 0 ? "-ml-[7px]" : ""}`}
        />
      ))}
    </span>
  );
}

export function OpenProjectLink({ project }: { project: Project }) {
  const originState = usePositionsOriginState();
  return (
    <Link
      to={`/projects/${project.id}`}
      state={originState}
      aria-label={positionsWording.text("projectColumns.openPositionTitle", { positionTitle: project.positionTitle })}
      title={positionsWording.text("projectColumns.openPositionTitle", { positionTitle: project.positionTitle })}
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-u-border-strong px-[11px] py-[5px] text-xs font-semibold text-u-text2 transition hover:border-u-text3 hover:bg-u-surface hover:text-u-text"
    >
      {positionsWording.text("projectColumns.open")}
      <Icon d={ICONS.arrowRight} size={13} />
    </Link>
  );
}

export function leadOf(team: TeamMember[]): TeamMember | undefined {
  // Leads are plural — a mandate always has at least one, and the first is who the list names.
  return team.find((seat) => seat.projectRoles.includes("LEAD"));
}
