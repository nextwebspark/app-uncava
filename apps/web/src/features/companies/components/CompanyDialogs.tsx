import { useQuery } from "@tanstack/react-query";
import { Modal } from "../../../components/ui";
import { messageFor } from "../../../lib/errorCodes";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyPerson, CompanyRow } from "../api/types";
import type { CompanyDialogTarget } from "../lib/companyDialog";
import { AddPersonDialog } from "./AddPersonDialog";
import { EditCompanyDialog } from "./EditCompanyDialog";
import { LinkGroupDialog } from "./LinkGroupDialog";
import { OffLimitsDialog } from "./OffLimitsDialog";
import { PlacementDialog } from "./PlacementDialog";

export function CompanyDialogs({
  target,
  companies,
  people,
  onClose,
  onArchived,
}: {
  target: CompanyDialogTarget | null;
  companies: readonly CompanyRow[];
  people: readonly CompanyPerson[];
  onClose: () => void;
  onArchived: () => void;
}) {
  const company = target && companies.find((candidate) => candidate.id === target.companyId);
  if (!company) return null;
  switch (target.kind) {
    case "edit":
      return <EditCompanyDialog company={company} companies={companies} onClose={onClose} onArchived={onArchived} />;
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
  }
}

/** The form opens on the term as agreed, which only the whole record carries. */
function OffLimitsOf({ company, onClose }: { company: CompanyRow; onClose: () => void }) {
  const detail = useQuery({
    queryKey: directoryApi.COMPANY_DETAIL_KEY(company.id),
    queryFn: ({ signal }) => directoryApi.companyDetail(company.id, signal),
  });
  if (detail.data) return <OffLimitsDialog detail={detail.data} onClose={onClose} />;
  if (!detail.isError) return null;
  return (
    <Modal open onClose={onClose} title={`Off-limits · ${company.name}`} closeButton>
      <p className="text-note text-u-text2">{messageFor(detail.error)}</p>
    </Modal>
  );
}
