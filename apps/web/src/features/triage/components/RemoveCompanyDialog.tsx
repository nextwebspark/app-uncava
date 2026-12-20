import { Button, Modal } from "../../../components/ui";
import type { TriageCompany } from "../api/types";
import { DECLINE_OFFERED } from "../lib/triageStages";
import { companiesWording } from "../wording";

/**
 * Confirms removing a company from the mandate. The copy says this deletes a decision, not the company, that a
 * later bulk add may take it back (Decline rules it out durably), and Remove sends the count of everyone mapped there.
 */
export function RemoveCompanyDialog({
  company,
  executiveCount,
  removing,
  onCancel,
  onConfirm,
}: {
  /** The company awaiting confirmation, or null when the dialog is closed. */
  company: TriageCompany | null;
  /** Everyone mapped at it, on any stage; undefined until read, and Remove waits for it. */
  executiveCount?: number;
  removing: boolean;
  onCancel: () => void;
  onConfirm: (company: TriageCompany) => void;
}) {
  if (!company) return null;

  return (
    <Modal open onClose={onCancel} title={companiesWording.text("removeCompanyDialog.removeCompanyName", { companyName: company.companyName })}>
      <p className="text-[13px]/[1.6] text-u-text2">
        {companiesWording.text("removeCompanyDialog.thisRemovesFromThisMandate", {
          companyName: company.companyName,
        })}
      </p>
      {!!executiveCount && (
        <p className="mt-2.5 text-[13px]/[1.6] text-u-text2">
          <span className="font-medium text-u-text">
            {companiesWording.text("removeCompanyDialog.hasExecutives", { companyName: company.companyName, executives: executiveCount })}
          </span>{" "}
          {companiesWording.text("removeCompanyDialog.theyStayOnTheCandidates")}
        </p>
      )}
      <p className="mt-2.5 text-[13px]/[1.6] text-u-text2">
        {companiesWording.text("removeCompanyDialog.theCompanyItselfIsNot")}
      </p>
      <p className="mt-2.5 text-[13px]/[1.6] text-u-text3">
        {DECLINE_OFFERED
          ? companiesWording.text("removeCompanyDialog.removingIsNotRememberedDecline")
          : companiesWording.text("removeCompanyDialog.removingIsNotRemembered")}
      </p>

      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={removing}>
          {companiesWording.text("removeCompanyDialog.cancel")}
        </Button>
        <Button
          variant="primary"
          loading={removing}
          disabled={executiveCount === undefined}
          onClick={() => onConfirm(company)}
        >
          {companiesWording.text("common.removeFromMandate")}
        </Button>
      </div>
    </Modal>
  );
}
