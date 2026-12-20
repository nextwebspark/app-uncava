import { Icon, ICONS } from "../../../components/layout/Icon";
import { Button, Modal, useToast } from "../../../components/ui";
import { copyText } from "../../../lib/clipboard";
import { saveBlob } from "../../../lib/saveBlob";
import { settingsWording } from "../wording";

/**
 * The one time a set of recovery codes is shown: only their hashes are kept. Only its own button closes it, so a stray
 * click cannot lose a set unseen, and the codes live in the caller's component state, never a query cache.
 */
export function RecoveryCodesModal({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const toast = useToast();
  const asText = codes.join("\n");

  const handleCopy = async () => {
    toast((await copyText(asText))
      ? settingsWording.text("recoveryCodesModal.recoveryCodesCopiedToast")
      : settingsWording.text("recoveryCodesModal.couldntCopySelectThemAndToast"));
  };

  const handleDownload = () =>
    saveBlob(
      new Blob(
        [`${settingsWording.text("recoveryCodesModal.fileTitle")}\n${settingsWording.text("recoveryCodesModal.fileNote")}\n\n${asText}\n`],
        { type: "text/plain" },
      ),
      "uncava-recovery-codes.txt",
    );

  return (
    <Modal
      open
      onClose={onDone}
      dismissible={false}
      title={settingsWording.text("recoveryCodesModal.saveYourRecoveryCodes")}
      className="md:w-[480px]"
      footer={<Button onClick={onDone}>{settingsWording.text("recoveryCodesModal.iveSavedThem")}</Button>}
    >
      <p className="mb-4 text-body text-u-text2">{settingsWording.text("recoveryCodesModal.ifYouLoseYourPhone")}</p>
      <ul
        aria-label={settingsWording.text("recoveryCodesModal.recoveryCodes")}
        className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-u-control border border-u-border-strong bg-u-raised px-4 py-3 font-mono text-body font-medium text-u-text"
      >
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={handleCopy}>
          <Icon d={ICONS.copy} size={14} />
          {settingsWording.text("recoveryCodesModal.copy")}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={handleDownload}>
          {settingsWording.text("recoveryCodesModal.download")}
        </Button>
      </div>
      <div className="mt-3 flex gap-2.5 rounded-lg border border-u-signal bg-u-signal-tint px-3 py-2.5 text-note text-u-text2">
        <Icon d={ICONS.warning} size={16} className="mt-px flex-none text-u-signal" />
        <span>
          {settingsWording.rich("recoveryCodesModal.bYouWontSeeThese", {}, {
            b: (chunks) => <b className="text-u-text">{chunks}</b>,
          })}
        </span>
      </div>
    </Modal>
  );
}
