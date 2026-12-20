import { Button } from "../../../components/ui";
import type { ConnectedMailbox } from "../api/mailboxApi";
import { providerLabel, type MailboxState } from "../lib/mailboxState";
import type { MailboxConnect } from "../lib/useMailboxConnect";
import { outreachWording } from "../wording";

/**
 * The line under the Outreach header that says what a connected mailbox needs before outreach can go on from it —
 * reconnecting, or moving off the old connection. Nothing while it is ready; connecting is the setup card's.
 */
export function MailboxBanner({ state, connector }: { state: MailboxState; connector: MailboxConnect }) {
  const strip = stripOf(state, connector);
  if (!strip) return null;
  return <div className="px-4 pt-3 md:px-6">{strip}</div>;
}

function stripOf(state: MailboxState, connector: MailboxConnect) {
  switch (state.kind) {
    case "loading":
    case "refused":
    case "unavailable":
    case "none":
    case "ready":
      return null;
    case "error":
      return (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-u-chip bg-u-offlimits-tint px-3.5 py-2.5 text-body text-u-text"
        >
          <span className="min-w-0 flex-1 basis-64">
            {outreachWording.rich("mailboxBanner.bProviderLabelDisconnectedBAccess", { providerLabel: providerLabel(state.connection.provider), address: state.connection.address }, {
              b: (chunks) => <b className="text-u-offlimits">{chunks}</b>,
            })}
          </span>
          <ReconnectButton connection={state.connection} connector={connector} />
        </div>
      );
    case "movesOffNylas": {
      const runs = state.connection.runsStoppedByMove;
      return (
        <div className="flex flex-wrap items-center gap-3 rounded-u-chip border border-u-border bg-u-raised px-3.5 py-2.5 text-body text-u-text">
          <span className="min-w-0 flex-1 basis-64">
            {outreachWording.rich(
              "mailboxBanner.reconnectYourMailbox",
              { provider: providerLabel(state.connection.provider), address: state.connection.address },
              { b: (chunks) => <b>{chunks}</b> },
            )}
            {runs > 0 && (
              <>
                {" "}
                <span className="text-u-offlimits">
                  {outreachWording.text("mailboxBanner.runningSequencesStop", { count: runs })}
                </span>
              </>
            )}
            {state.connection.bookingLink && <> {outreachWording.text("mailboxBanner.bookingLinkStops")}</>}
          </span>
          <ReconnectButton connection={state.connection} connector={connector} />
        </div>
      );
    }
    case "readScopeMissing":
      return (
        <div className="flex flex-wrap items-center gap-3 rounded-u-chip border border-u-border bg-u-raised px-3.5 py-2.5 text-body text-u-text">
          <span className="min-w-0 flex-1 basis-64">
            {outreachWording.rich("mailboxBanner.bReconnectToShowReplies", { address: state.connection.address }, {
              b: (chunks) => <b>{chunks}</b>,
            })}
          </span>
          <ReconnectButton connection={state.connection} connector={connector} />
        </div>
      );
  }
}

function ReconnectButton({ connection, connector }: { connection: ConnectedMailbox; connector: MailboxConnect }) {
  return (
    <Button
      variant="secondary"
      size="xs"
      className="ms-auto"
      loading={connector.connectingProvider === connection.provider}
      onClick={() => connector.connect(connection.provider)}
    >
      {outreachWording.text("mailboxBanner.reconnect")}
    </Button>
  );
}
