import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ICONS } from "../../../components/layout/Icon";
import { useToast } from "../../../components/ui";
import { ActionMenu, MenuItem } from "../../../components/ui/ActionMenu";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { DrawerSection } from "../../../components/ui/DetailList";
import { formatInstantDate, todayKey } from "../../../lib/datetime";
import { messageFor } from "../../../lib/errorCodes";
import type { ClientDetail } from "../../clients/api/types";
import { ClientPositions } from "../../clients/components/ClientRecordParts";
import { usePositionsOriginState } from "../../projects/lib/positionsOrigin";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyDetail, Placement } from "../api/types";
import { companyDirectoryWording } from "../wording";
import type { CompanyDrawerActions } from "./CompanyDrawer";
import { SectionAction } from "./CompanyOverviewTab";

export function CompanyPositionsTab({
  detail: { company, placements },
  client,
  actions,
}: {
  detail: CompanyDetail;
  client: ClientDetail;
  actions: CompanyDrawerActions;
}) {
  const navigate = useNavigate();
  const origin = usePositionsOriginState();
  const archived = company.archivedAt !== null;
  return (
    <>
      <DrawerSection
        title="Open positions"
        action={!archived && <SectionAction label="New position" onClick={actions.onNewPosition} />}
      >
        <ClientPositions
          client={client}
          headed={false}
          onOpenMandate={(projectId) => navigate(`/projects/${projectId}`, { state: origin })}
        />
      </DrawerSection>
      <DrawerSection
        title="Placements by us"
        action={!archived && <SectionAction label="Add a placement" onClick={() => actions.onDialog("placement")} />}
      >
        {placements.length === 0 ? (
          <p className="text-note text-u-text3">{companyDirectoryWording.text("drawer.noPlacements")}</p>
        ) : (
          <ul className="divide-y divide-u-border">
            {placements.map((placement) => (
              <PlacementRow
                key={placement.id}
                companyId={company.id}
                placement={placement}
                // Its title is withheld from whoever is not on its position, and so is changing it.
                readOnly={archived || placement.roleTitle === null}
                onEdit={() => actions.onDialog("placement", placement)}
              />
            ))}
          </ul>
        )}
      </DrawerSection>
    </>
  );
}

function PlacementRow({
  companyId,
  placement,
  readOnly,
  onEdit,
}: {
  companyId: string;
  placement: Placement;
  readOnly: boolean;
  onEdit: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [removing, setRemoving] = useState(false);
  const name = placement.personName ?? companyDirectoryWording.text("addPlacement.personNoLongerHere");
  const removal = useMutation({
    mutationFn: () => directoryApi.removePlacement(companyId, placement.id),
    onSuccess: () => {
      setRemoving(false);
      directoryApi.refreshCompanies(queryClient);
      toast.success(companyDirectoryWording.text("addPlacement.removedToast"));
    },
    onError: (error) => toast.error(messageFor(error)),
  });
  return (
    <li className="flex items-center gap-2 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-medium text-u-text">
          {[name, placement.roleTitle].filter(Boolean).join(" · ")}
        </span>
        <span className="block text-meta text-u-text3">
          started {formatInstantDate(placement.startDate)}
          {placement.guaranteeUntil &&
            ` · guarantee ${placement.guaranteeUntil < todayKey() ? "ended" : "until"} ${formatInstantDate(placement.guaranteeUntil)}`}
        </span>
      </span>
      {!readOnly && (
        <ActionMenu label={`${name} placement options`}>
          {(close) => (
            <>
              <MenuItem
                icon={ICONS.pencil}
                onSelect={() => {
                  close();
                  onEdit();
                }}
              >
                Edit placement
              </MenuItem>
              <MenuItem
                icon={ICONS.trash}
                tone="danger"
                onSelect={() => {
                  close();
                  setRemoving(true);
                }}
              >
                Remove placement
              </MenuItem>
            </>
          )}
        </ActionMenu>
      )}
      <ConfirmDialog
        open={removing}
        title="Remove this placement?"
        confirmLabel="Remove placement"
        pending={removal.isPending}
        onConfirm={() => removal.mutate()}
        onClose={() => setRemoving(false)}
      >
        <p>{companyDirectoryWording.text("addPlacement.removingIt", { name })}</p>
      </ConfirmDialog>
    </li>
  );
}
