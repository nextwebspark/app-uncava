import { lazily } from "../../../lib/lazily";
import { workspaceRoleLabel } from "../lib/vocabulary";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "../../../components/layout/PageHeader";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { Button, EmptyState } from "../../../components/ui";
import { ColumnPicker, hideableColumnsOf } from "../../../components/ui/ColumnPicker";
import { GridFilterButton } from "../../../components/ui/GridFilters";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { useColumnVisibility } from "../../../lib/useColumnVisibility";
import { EMPTY_GRID_LAYOUT, layoutColumnsOf, useGridLayout } from "../../../lib/useGridLayout";
import { useGridPaging } from "../../../lib/useGridPaging";
import { useGridSort, WORKSPACE_SCOPE } from "../../../lib/useGridSort";
import { cn } from "../../../lib/cn";
import { filterSpec, useLocalGridFilters } from "../../../lib/useLocalGridFilters";
import { useAuth } from "../../auth/AuthProvider";
import type { WorkspaceRole } from "../../auth/api/types";
import * as projectsApi from "../../projects/api/projectsApi";
import { isActive } from "../../projects/lib/filtering";
import * as workspaceApi from "../api/workspaceApi";
import type { Member } from "../api/types";
import { InviteModal } from "../components/InviteModal";
import { PendingInvitations } from "../components/MemberManagement";
import { MembersList } from "../components/MembersList";
import {
  MEMBER_COLUMN_VISIBILITY,
  MEMBER_SORT_FIELDS,
  memberColumnsOf,
  type MemberSortField,
} from "../lib/memberColumns";
import { workspaceWording } from "../wording";

const memberLayoutColumns = lazily(() => layoutColumnsOf(memberColumnsOf()));
const hideableMemberColumns = lazily(() => hideableColumnsOf(memberColumnsOf()));


const DEFAULT_MEMBER_SORT = { field: "name", direction: "asc" } as const;

const memberColumnFilters = lazily(() => [
  filterSpec<Member, WorkspaceRole>({
    id: "roles",
    label: workspaceWording.text("teamPage.workspaceRole"),
    valuesOf: (member) => member.roles,
    labelOf: workspaceRoleLabel,
    order: ["ADMIN", "MEMBER", "CLIENT"],
  }),
]);

/**
 * The one roster: who's here, their workspace role and how many positions they carry, and the invitations still
 * waiting. An admin changes roles, removes people and resends or revokes invitations here; everyone else reads it.
 */
export function TeamPage() {
  const { user } = useAuth();
  const isAdmin = user?.workspace?.roles.includes("ADMIN") ?? false;
  const [inviteOpen, setInviteOpen] = useState(false);
  const [sort, setSort] = useGridSort<MemberSortField>(
    "members",
    WORKSPACE_SCOPE,
    MEMBER_SORT_FIELDS,
    DEFAULT_MEMBER_SORT,
  );
  const [columnVisibility, setColumnVisibility] = useColumnVisibility(
    "members",
    WORKSPACE_SCOPE,
    MEMBER_COLUMN_VISIBILITY,
  );
  const [layout, setLayout] = useGridLayout("members", memberLayoutColumns());
  const paging = useGridPaging();

  const { data: members = [], isError } = useQuery({
    queryKey: workspaceApi.MEMBERS_KEY,
    queryFn: workspaceApi.members,
  });
  const { data: projects = [] } = useQuery({
    queryKey: projectsApi.PROJECTS_KEY,
    queryFn: projectsApi.projects,
  });

  // One pass over the mandates, because the column reads this per cell and its comparator twice per
  // comparison: walking every seat on each call would make a sort click quadratic in the roster.
  const activeCountByMember = useMemo(() => {
    const counts = new Map<string, number>();
    for (const project of projects) {
      if (!isActive(project)) continue;
      for (const seat of project.team) {
        counts.set(seat.memberId, (counts.get(seat.memberId) ?? 0) + 1);
      }
    }
    return counts;
  }, [projects]);
  const activeCount = useCallback(
    (memberId: string) => activeCountByMember.get(memberId) ?? 0,
    [activeCountByMember],
  );

  const {
    rows,
    filters: columnFilters,
    inForce: columnFiltered,
    key: columnFilterKey,
  } = useLocalGridFilters(members, memberColumnFilters());

  const { reset: resetPage, clampTo } = paging;
  useEffect(() => {
    resetPage();
  }, [resetPage, sort, columnFilterKey]);
  useEffect(() => {
    clampTo(rows.length);
  }, [clampTo, rows.length]);

  // A refused roster falls back to the [] default, and the header would then report "0 members" — a
  // count the caller was never allowed to read, stated as fact. Say what happened instead.
  if (isError) {
    return (
      <>
        <PageHeader title={workspaceWording.text("teamPage.team")} subtitle={workspaceWording.text("teamPage.eachPositionHasItsOwn")} />
        <EmptyState
          icon={<Icon d={ICONS.lock} size={24} />}
          title={workspaceWording.text("teamPage.couldntLoadTheRosterTitle")}
          body={workspaceWording.text("teamPage.youMayNoLongerHave")}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={workspaceWording.text("teamPage.team")}
        subtitle={workspaceWording.text("teamPage.membersCountMembersCount", {
          membersCount: members.length,
          teamSubtitle: workspaceWording.text("teamPage.subtitle"),
        })}
        action={
          isAdmin && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setInviteOpen(true)}
            >
              <Icon d={ICONS.plus} size={15} />
              {workspaceWording.text("teamPage.invite")}
            </Button>
          )
        }
      />

      {/* Below `md` the Columns menu is hidden, so a roster with nothing to filter would leave an empty row. */}
      <div
        className={cn("mb-3.5 items-center gap-2.5", Object.keys(columnFilters).length > 0 ? "flex" : "hidden md:flex")}
      >
        <GridFilterButton filters={columnFilters} resultLabel={workspaceWording.text("teamPage.rowsCountOfMembersCountMembers", {
          rowsCount: rows.length,
          membersCount: members.length,
        })} />
        <div className="ms-auto hidden md:flex">
          <ColumnPicker
            columns={hideableMemberColumns()}
            visibility={columnVisibility}
            defaults={MEMBER_COLUMN_VISIBILITY}
            onChange={setColumnVisibility}
            onResetLayout={() => setLayout(EMPTY_GRID_LAYOUT)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <MembersList
          members={rows}
          columnFilters={columnFilters}
          filtered={columnFiltered}
          activeCount={activeCount}
          canManage={isAdmin}
          sort={sort}
          onSortChange={setSort}
          columnVisibility={columnVisibility}
          onColumnVisibilityChange={setColumnVisibility}
          layout={layout}
          onLayoutChange={setLayout}
          pagination={paging.pagination}
          onPaginationChange={paging.onPaginationChange}
        />
        <PaginationBar
          page={paging.page}
          size={paging.size}
          totalCount={rows.length}
          onPage={paging.setPage}
          onSize={paging.setSize}
          autoHide
        />
      </div>

      <PendingInvitations canManage={isAdmin} />

      {inviteOpen && <InviteModal open onClose={() => setInviteOpen(false)} />}
    </>
  );
}
