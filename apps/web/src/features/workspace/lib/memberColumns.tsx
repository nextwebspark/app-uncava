import { lazily } from "../../../lib/lazily";
import { workspaceRoleLabel } from "./vocabulary";
import {
  createColumnHelper,
  tableFeatures,
  type ColumnPinningState,
  type ColumnVisibilityState,
} from "@tanstack/react-table";
import { Avatar } from "../../../components/ui";
import {
  LOCAL_ROW_MODELS,
  DATA_GRID_FEATURES,
  DataGridCell,
  type DataGridColumnLayout,
} from "../../../components/ui/DataGrid";
import { TruncatedText } from "../../../components/ui/TruncatedText";
import { compareNumber, compareText } from "../../../lib/gridSortFns";
import type { Member } from "../api/types";
import { MemberRoleSelect, RemoveMemberButton } from "../components/MemberManagement";
import { workspaceWording } from "../wording";

/** How many mandates a member currently carries — counted on the page, read by the column. */
interface MemberTableMeta {
  activeCount: (memberId: string) => number;
  /** An admin's roster: the role is a picker and each row can be removed. */
  canManage: boolean;
  currentUserId: string | undefined;
}

/** A firm's roster is one query of tens of rows, so the grid sorts and pages it itself. */
export const memberTableFeatures = tableFeatures({
  ...DATA_GRID_FEATURES,
  ...LOCAL_ROW_MODELS,
  columnMeta: {} as DataGridColumnLayout,
  tableMeta: {} as MemberTableMeta,
});

const helper = createColumnHelper<typeof memberTableFeatures, Member>();

export const memberColumnsOf = lazily(() =>
  helper.columns([
  helper.accessor("fullName", {
    id: "name",
    header: workspaceWording.text("memberColumns.member"),
    enableHiding: false,
    meta: { share: 26, min: 220 },
    sortFn: (a, b) => compareText(a.original.fullName, b.original.fullName),
    cell: (info) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <Avatar
          id={info.row.original.memberId}
          name={info.getValue()}
          src={info.row.original.avatarUrl}
        />
        <TruncatedText value={info.getValue()} className="font-sans text-[13px] text-u-text" />
        {info.row.original.userId === info.table.options.meta?.currentUserId && <YouMark />}
      </span>
    ),
  }),

  helper.accessor("email", {
    id: "email",
    header: workspaceWording.text("memberColumns.email"),
    meta: { share: 26, min: 200 },
    sortFn: (a, b) => compareText(a.original.email, b.original.email),
    cell: (info) => <DataGridCell value={info.getValue()} muted />,
  }),

  helper.display({
    id: "roles",
    header: (context) =>
      context.table.options.meta?.canManage
        ? workspaceWording.text("memberColumns.workspaceRole")
        : workspaceWording.text("memberColumns.workspaceRoles"),
    enableSorting: false,
    meta: { share: 20, min: 160 },
    cell: (info) =>
      info.table.options.meta?.canManage ? (
        <MemberRoleSelect member={info.row.original} />
      ) : (
        <DataGridCell value={info.row.original.roles.map(workspaceRoleLabel).join(" · ")} />
      ),
  }),

  helper.display({
    id: "projects",
    header: workspaceWording.text("memberColumns.activePositions"),
    meta: { share: 0, min: 156 },
    // The count is the page's, not the row's — it is a fact about the project list, which the roster
    // response does not carry — so the comparator reads it back off the table's meta.
    sortFn: (a, b) =>
      compareNumber(
        a.table.options.meta?.activeCount(a.original.memberId),
        b.table.options.meta?.activeCount(b.original.memberId),
      ),
    cell: (info) => {
      const count = info.table.options.meta?.activeCount(info.row.original.memberId) ?? 0;
      return <DataGridCell value={workspaceWording.text("common.activePositionsCount", { count })} muted />;
    },
  }),

  helper.display({
    id: "remove",
    header: "",
    enableSorting: false,
    enableHiding: false,
    meta: { share: 0, min: 56 },
    cell: (info) => (info.table.options.meta?.canManage ? <RemoveMemberButton member={info.row.original} /> : null),
  }),
  ]),
);

export const MEMBER_SORT_FIELDS = ["name", "email", "projects"] as const;

export type MemberSortField = (typeof MEMBER_SORT_FIELDS)[number];

export const MEMBER_COLUMN_VISIBILITY: ColumnVisibilityState = {};

export const MEMBER_COLUMN_PINNING: ColumnPinningState = { start: ["name"], end: [] };

function YouMark() {
  return <span className="flex-none font-mono text-eyebrow text-u-text3">
    {workspaceWording.text("memberColumns.you")}
  </span>;
}
