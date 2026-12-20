import type { IntegrationProvider } from "../api/types";
import { settingsWording } from "../wording";
import { INTEGRATION_PROVIDERS } from "./integrationProviders";

/** "6 mailboxes connected through this app." — Zoom connects accounts, not mailboxes. */
export function connectionsLine(provider: IntegrationProvider, count: number): string {
  return settingsWording.text("integrationConnections.connectedThroughThisApp", {
    connects: INTEGRATION_PROVIDERS[provider].connects,
    count,
  });
}

/** "6 mailboxes are connected through your app.", the return dialog's. */
export function connectionsThroughYourApp(provider: IntegrationProvider, count: number): string {
  return settingsWording.text("integrationConnections.connectedThroughYourApp", {
    connects: INTEGRATION_PROVIDERS[provider].connects,
    count,
  });
}
