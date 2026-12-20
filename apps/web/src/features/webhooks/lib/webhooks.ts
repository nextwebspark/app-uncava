import { formatInstantDate, formatTimeAgo } from "../../../lib/format";
import type { WebhookDelivery, WebhookEndpoint, WebhookEventType } from "../api/types";
import { webhooksWording } from "../wording";

/** What an endpoint may hear about, in `SettingsWebhooks.dc.html`'s order and words. */
export const WEBHOOK_EVENTS: readonly { type: WebhookEventType; note: string }[] = [
  {
    type: "candidate.status_changed",
    get note() { return webhooksWording.text("webhooks.anExecutivesStatusChangedOn"); },
  },
  { type: "candidate.added", get note() { return webhooksWording.text("webhooks.anExecutiveWasAddedTo"); } },
  { type: "candidate.removed", get note() { return webhooksWording.text("webhooks.anExecutiveWasRemovedFrom"); } },
  { type: "company.stage_changed", get note() { return webhooksWording.text("webhooks.aCompanyMovedToAnother"); } },
  { type: "position.created", get note() { return webhooksWording.text("webhooks.aPositionWasOpened"); } },
];

export const DEFAULT_EVENTS: readonly WebhookEventType[] = ["candidate.status_changed", "company.stage_changed"];

/** An absolute https address with a host: the shape the API accepts; where it resolves is checked on every send. */
export function isHttpsAddress(value: string): boolean {
  return /^https:\/\/[^\s/]+\.[^\s/]+/.test(value.trim());
}

/** @untranslated HTTP's own reason phrases, protocol text drawn beside the status code. */
const REASON_PHRASES: Record<number, string> = {
  200: "OK",
  201: "Created",
  202: "Accepted",
  204: "No Content",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  408: "Request Timeout",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
};

const FAILURES = new Set(["TIMEOUT", "UNREACHABLE", "PRIVATE_ADDRESS"]);

/** What a line says about the answer: a status code and its phrase, a known failure, or the server's own words. */
export function answerOf(statusCode: number | null, error: string | null): Record<string, string | number> {
  if (statusCode != null) {
    const phrase = REASON_PHRASES[statusCode];
    return { answer: phrase ? "status" : "code", code: statusCode, phrase: phrase ?? "", error: "" };
  }
  if (!error) return { answer: "none", code: 0, phrase: "", error: "" };
  if (FAILURES.has(error)) return { answer: error, code: 0, phrase: "", error: "" };
  return { answer: "other", code: 0, phrase: "", error: error.charAt(0).toLowerCase() + error.slice(1) };
}

/** "Added by Yara Haddad on 2 Oct 2026 · 3 events". */
export function addedLineOf(endpoint: WebhookEndpoint): string {
  return webhooksWording.text("webhooks.addedLine", {
    named: endpoint.createdByName ? "yes" : "no",
    name: endpoint.createdByName ?? "",
    date: formatInstantDate(endpoint.createdAt) ?? "",
    events: endpoint.events.length,
  });
}

/** The row's second line: how its last delivery went. */
export function lastLineOf(endpoint: WebhookEndpoint, now: Date = new Date()): string {
  const answer = answerOf(endpoint.lastStatusCode, endpoint.lastError);
  if (endpoint.status === "DISABLED" && endpoint.consecutiveFailures > 0) {
    return webhooksWording.text("webhooks.lastFailed", { count: endpoint.consecutiveFailures, ...answer });
  }
  if (!endpoint.lastDeliveryStatus || !endpoint.lastDeliveryAt) return webhooksWording.text("webhooks.nothingSentYet");
  const when = formatTimeAgo(endpoint.lastDeliveryAt, now);
  if (endpoint.lastDeliveryStatus === "DELIVERED") return webhooksWording.text("webhooks.deliveredAgo", { when, ...answer });
  if (endpoint.lastDeliveryStatus === "FAILED") return webhooksWording.text("webhooks.failedAgo", { when, ...answer });
  return webhooksWording.text("webhooks.lastLineInFlight", answer);
}

/** "12 minutes ago · 6 tries · timed out after 10 seconds". */
export function deliveryLineOf(delivery: WebhookDelivery, now: Date = new Date()): string {
  const inFlight = delivery.status === "PENDING" || delivery.status === "SENDING";
  return webhooksWording.text("webhooks.deliveryLine", {
    when: formatTimeAgo(delivery.createdAt, now),
    tries: delivery.attempts,
    state: !inFlight ? "done" : delivery.attempts === 0 ? "waiting" : "retrying",
    ...answerOf(delivery.lastStatusCode, delivery.lastError),
  });
}
