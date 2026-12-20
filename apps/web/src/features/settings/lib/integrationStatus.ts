import { daysUntil } from "../../../lib/format";
import type { WorkspaceIntegration } from "../api/types";
import { settingsWording } from "../wording";

/** The same 30 days the admins' warning emails start at. */
export const EXPIRY_WARNING_DAYS = 30;

export type IntegrationTone = "neutral" | "muted" | "ok" | "warning" | "failing";

export interface IntegrationStatus {
  pill: string;
  tone: IntegrationTone;
  summary: string;
}

/**
 * A provider card's pill and the line under its title. A refusal outranks an expiry, and an expiry outranks the
 * verified mark; an own app nobody has checked yet is plainly "Own app".
 */
export function integrationStatus(
  integration: WorkspaceIntegration,
  { openedOwn = false }: { openedOwn?: boolean } = {},
): IntegrationStatus {
  if (integration.mode === "SHARED") {
    if (openedOwn) {
      const summary = settingsWording.text("integrationStatus.yourOwnAppNotSaved");
      return { pill: settingsWording.text("integrationStatus.notSavedYet"), tone: "neutral", summary };
    }
    return integration.sharedOffered
      ? { pill: settingsWording.text("common.sharedApp"), tone: "neutral", summary: settingsWording.text("integrationStatus.uncavasSharedApp") }
      : {
          pill: settingsWording.text("integrationStatus.notSetUp"),
          tone: "muted",
          summary: settingsWording.text("integrationStatus.notConnectedYetUncavasShared"),
        };
  }

  const summary = ownAppSummary(integration);
  const daysLeft = secretDaysLeft(integration);
  if (integration.keysRefusedWith) return { pill: settingsWording.text("integrationStatus.keysRefused"), tone: "failing", summary };
  if (daysLeft !== null && daysLeft < 0) return { pill: settingsWording.text("integrationStatus.secretExpired"), tone: "failing", summary };
  if (daysLeft !== null && daysLeft <= EXPIRY_WARNING_DAYS) {
    return { pill: daysLeft === 0 ? settingsWording.text("integrationStatus.expiresToday") : settingsWording.text("integrationStatus.expiresInDayCount", { dayCount: dayCount(daysLeft) }), tone: "warning", summary };
  }
  return integration.keysCheckedAt
    ? { pill: settingsWording.text("integrationStatus.ownAppVerified"), tone: "ok", summary }
    : { pill: settingsWording.text("integrationStatus.ownApp"), tone: "neutral", summary };
}

/** Whole days until an own app's secret expires, negative once it has; null where it never does. */
export function secretDaysLeft(integration: WorkspaceIntegration): number | null {
  return integration.mode === "OWN" && integration.secretExpiresOn ? daysUntil(integration.secretExpiresOn) : null;
}

/** "3f2a9c71…8f05": a long client ID's start and end, enough to tell two apps apart. */
export function shortClientId(clientId: string): string {
  return clientId.length > 16 ? `${clientId.slice(0, 8)}…${clientId.slice(-4)}` : clientId;
}

export function dayCount(days: number): string {
  return settingsWording.text("common.days", { days });
}

function ownAppSummary(integration: WorkspaceIntegration): string {
  return [
    "Your own app",
    integration.clientId ? shortClientId(integration.clientId) : null,
    integration.secretHint ? `secret ••••${integration.secretHint}` : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
}
