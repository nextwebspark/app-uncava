import { useState } from "react";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { Button, useToast } from "../../../components/ui";
import { messageFor } from "../../../lib/errorCodes";
import * as authApi from "../../auth/api/authApi";
import { DeleteAccountModal } from "./DeleteAccountModal";
import { settingsWording } from "../wording";

/**
 * Settings → Profile's foot (`Settings.dc.html`, `profile`): the account's own copy, and its deletion. What the person
 * added inside a workspace is that workspace's, and its admin exports it from Data & retention.
 */
export function AccountDataCards() {
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await authApi.saveAccountData();
    } catch (error) {
      toast.error(messageFor(error));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <section
        aria-label={settingsWording.text("accountDataCards.downloadMyData")}
        className="mt-4 rounded-u-card border border-u-border bg-u-raised p-5"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <h2 className="text-body font-semibold">{settingsWording.text("accountDataCards.downloadMyData")}</h2>
            <p className="mt-1 max-w-[520px] font-mono text-meta text-u-text3">
              {settingsWording.text("accountDataCards.yourAccountAsAJson")}
            </p>
          </div>
          <Button variant="secondary" loading={downloading} onClick={() => void handleDownload()}>
            <Icon d={ICONS.download} size={14} />
            {settingsWording.text("accountDataCards.download")}
          </Button>
        </div>
      </section>

      <section
        aria-label={settingsWording.text("common.deleteMyAccount")}
        className="mt-4 rounded-u-card border border-u-offlimits bg-u-offlimits-tint p-5"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex-1">
            <h2 className="text-body font-semibold text-u-offlimits">
              {settingsWording.text("common.deleteMyAccount")}
            </h2>
            <p className="mt-1 font-mono text-meta text-u-text3">
              {settingsWording.text("accountDataCards.youLeaveEveryWorkspaceAnd")}
            </p>
          </div>
          <Button
            variant="secondary"
            className="border-u-offlimits text-u-offlimits hover:border-u-offlimits hover:bg-u-offlimits hover:text-white"
            onClick={() => setDeleting(true)}
          >
            {settingsWording.text("accountDataCards.delete")}
          </Button>
        </div>
      </section>

      {deleting && <DeleteAccountModal onClose={() => setDeleting(false)} />}
    </>
  );
}
