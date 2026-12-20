import { Button, Modal } from "../../../components/ui";
import type { ApiKey } from "../api/types";
import { settingsWording } from "../wording";

export function RevokeApiKeyModal({
  apiKey,
  ownKey,
  revoking,
  onConfirm,
  onClose,
}: {
  apiKey: ApiKey;
  ownKey: boolean;
  revoking: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const whatStops =
    apiKey.kind === "SERVICE"
      ? settingsWording.text("revokeApiKeyModal.everyIntegrationUsingThisWorkspace")
      : ownKey || !apiKey.ownerName
        ? settingsWording.text("revokeApiKeyModal.anythingUsingThisKeyStops")
        : settingsWording.text("revokeApiKeyModal.anythingUsingTheirKeyStops", { ownerName: apiKey.ownerName });

  return (
    <Modal
      open
      onClose={onClose}
      title={settingsWording.text("revokeApiKeyModal.revokeName", { name: apiKey.name })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {settingsWording.text("revokeApiKeyModal.cancel")}
          </Button>
          <Button
            variant="danger"
            loading={revoking}
            onClick={onConfirm}
          >
            {settingsWording.text("revokeApiKeyModal.revokeKey")}
          </Button>
        </>
      }
    >
      <p className="text-[13px] text-u-text2">{whatStops}</p>
    </Modal>
  );
}
