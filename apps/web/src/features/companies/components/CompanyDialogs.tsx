import { useQuery } from "@tanstack/react-query";
import { Modal, useToast } from "../../../components/ui";
import { messageFor } from "../../../lib/errorCodes";
import * as clientsApi from "../../clients/api/clientsApi";
import { ArchiveClientDialog } from "../../clients/components/ClientArchive";
import { unitsWording } from "../../clients/wording";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyPerson, CompanyRow } from "../api/types";
import type { CompanyDialogTarget } from "../lib/companyDialog";
import { AddPersonDialog } from "./AddPersonDialog";
import { LinkGroupDialog } from "./LinkGroupDialog";
import { OffLimitsDialog } from "./OffLimitsDialog";
import { PlacementDialog } from "./PlacementDialog";

export function CompanyDialogs({
  target,
  companies,
  people,
  onClose,
}: {
  target: CompanyDialogTarget | null;
  companies: readonly CompanyRow[];
  people: readonly CompanyPerson[];
  onClose: () => void;
}) {
  const company = target && companies.find((candidate) => candidate.id === target.companyId);
  if (!company) return null;
  switch (target.kind) {
    case "person":
      return <AddPersonDialog company={company} onClose={onClose} />;
    case "off-limits":
      return <OffLimitsOf company={company} onClose={onClose} />;
    case "group":
      return <LinkGroupDialog company={company} companies={companies} onClose={onClose} />;
    case "placement":
      return (
        <PlacementDialog
          company={company}
          people={people.filter((person) => person.companyId === company.id)}
          placement={target.placement ?? null}
          onClose={onClose}
        />
      );
    case "archive":
      return <ArchiveOf company={company} onClose={onClose} />;
  }
}

/** The question names the positions still live there, so it waits for the record that lists them. */
function ArchiveOf({ company, onClose }: { company: CompanyRow; onClose: () => void }) {
  const toast = useToast();
  const record = useQuery({
    queryKey: clientsApi.clientKey(company.id),
    queryFn: () => clientsApi.client(company.id),
  });
  if (!record.data) return record.isError ? <Unread title={company.name} error={record.error} onClose={onClose} /> : null;
  return (
    <ArchiveClientDialog
      client={record.data}
      onClose={onClose}
      onArchived={() => {
        toast.success(unitsWording.text("clientArchive.archivedToast", { name: company.name }));
        onClose();
      }}
    />
  );
}

/** The form opens on the term as agreed, which only the whole record carries. */
function OffLimitsOf({ company, onClose }: { company: CompanyRow; onClose: () => void }) {
  const detail = useQuery({
    queryKey: directoryApi.COMPANY_DETAIL_KEY(company.id),
    queryFn: ({ signal }) => directoryApi.companyDetail(company.id, signal),
  });
  if (detail.data) return <OffLimitsDialog detail={detail.data} onClose={onClose} />;
  if (!detail.isError) return null;
  return <Unread title={`Off-limits · ${company.name}`} error={detail.error} onClose={onClose} />;
}

function Unread({ title, error, onClose }: { title: string; error: unknown; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={title} closeButton>
      <p className="text-note text-u-text2">{messageFor(error)}</p>
    </Modal>
  );
}
