import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import { outreachWording } from "../wording";

/** Stopping a sequence cannot be undone: nothing more is sent and the run cannot be resumed. */
export function StopRunDialog({
  open,
  name,
  pending,
  onConfirm,
  onClose,
}: {
  open: boolean;
  /** Whose sequence, when it is known. */
  name: string | null;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      title={name ? outreachWording.text("stopRunDialog.stopNameSSequence", { name }) : outreachWording.text("stopRunDialog.stopThisSequence")}
      confirmLabel={outreachWording.text("common.stopSequence")}
      pending={pending}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <p>{outreachWording.text("stopRunDialog.remainingEmailsWontBeSent")}</p>
    </ConfirmDialog>
  );
}
