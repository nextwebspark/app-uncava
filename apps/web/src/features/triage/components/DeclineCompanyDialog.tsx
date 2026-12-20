import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import type { TriageCompany } from "../api/types";
import { companiesWording } from "../wording";

/** Asked before declining a company with people mapped at it: they are declined with it, and come back with it. */
export function DeclineCompanyDialog({
  company,
  executiveCount,
  declining,
  onCancel,
  onConfirm,
}: {
  /** The company awaiting confirmation, or null when the dialog is closed. */
  company: TriageCompany | null;
  executiveCount: number;
  declining: boolean;
  onCancel: () => void;
  onConfirm: (company: TriageCompany) => void;
}) {
  if (!company) return null;

  return (
    <ConfirmDialog
      open
      title={companiesWording.text("declineCompanyDialog.declineCompanyName", { companyName: company.companyName })}
      confirmLabel={companiesWording.text("declineCompanyDialog.declineCompany")}
      pending={declining}
      onConfirm={() => onConfirm(company)}
      onClose={onCancel}
    >
      <p>
        <span className="font-medium text-u-text">
          {companiesWording.text("declineCompanyDialog.hasExecutives", { companyName: company.companyName, executives: executiveCount })}
        </span>
      </p>
      <p>{companiesWording.text("declineCompanyDialog.backToUniverseBringsThe")}</p>
    </ConfirmDialog>
  );
}
