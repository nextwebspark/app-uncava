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

const REASON_PHRASES: Record<number, string> = {
  200: "OK",
  get 201() { return webhooksWording.text("webhooks.created"); },
  get 202() { return webhooksWording.text("webhooks.accepted"); },
  get 204() { return webhooksWording.text("webhooks.noContent"); },
  get 400() { return webhooksWording.text("webhooks.badRequest"); },
  get 401() { return webhooksWording.text("webhooks.unauthorized"); },
  get 403() { return webhooksWording.text("webhooks.forbidden"); },
  get 404() { return webhooksWording.text("webhooks.notFound"); },
  get 408() { return webhooksWording.text("webhooks.requestTimeout"); },
  get 429() { return webhooksWording.text("webhooks.tooManyRequests"); },
  get 500() { return webhooksWording.text("webhooks.internalServerError"); },
  get 502() { return webhooksWording.text("webhooks.badGateway"); },
  get 503() { return webhooksWording.text("webhooks.serviceUnavailable"); },
  get 504() { return webhooksWording.text("webhooks.gatewayTimeout"); },
};

const FAILURES: Record<string, string> = {
  get TIMEOUT() { return webhooksWording.text("webhooks.timedOut"); },
  get UNREACHABLE() { return webhooksWording.text("webhooks.couldNotConnect"); },
  get PRIVATE_ADDRESS() { return webhooksWording.text("webhooks.notPublic"); },
};

/** "503 Service Unavailable", "timed out after 10 seconds": the answer, or why there was none. */
export function answerOf(statusCode: number | null, error: string | null): string | null {
  if (statusCode != null) {
    const phrase = REASON_PHRASES[statusCode];
    return phrase ? `${statusCode} ${phrase}` : webhooksWording.text("webhooks.httpStatus", { code: statusCode });
  }
  if (!error) return null;
  return FAILURES[error] ?? error.charAt(0).toLowerCase() + error.slice(1);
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
    return [webhooksWording.text("webhooks.lastFailed", { count: endpoint.consecutiveFailures }), answer].filter(Boolean).join(" · ");
  }
  if (!endpoint.lastDeliveryStatus || !endpoint.lastDeliveryAt) return webhooksWording.text("webhooks.nothingSentYet");
  const when = formatTimeAgo(endpoint.lastDeliveryAt, now);
  if (endpoint.lastDeliveryStatus === "DELIVERED") return [webhooksWording.text("webhooks.deliveredAgo", { when }), answer].filter(Boolean).join(" · ");
  if (endpoint.lastDeliveryStatus === "FAILED") return [webhooksWording.text("webhooks.failedAgo", { when }), answer].filter(Boolean).join(" · ");
  return answer ? webhooksWording.text("webhooks.retryingLastAnswerAnswer", { answer }) : webhooksWording.text("webhooks.sending");
}

/** "12 minutes ago · 6 tries · timed out after 10 seconds". */
export function deliveryLineOf(delivery: WebhookDelivery, now: Date = new Date()): string {
  const tries = delivery.attempts > 1 ? webhooksWording.text("webhooks.tries", { count: delivery.attempts }) : null;
  const last = answerOf(delivery.lastStatusCode, delivery.lastError);
  let outcome: string | null = last;
  if (delivery.status === "PENDING" || delivery.status === "SENDING") {
    outcome =
      delivery.attempts === 0
        ? webhooksWording.text("webhooks.waitingToSend")
        : last
          ? webhooksWording.text("webhooks.retryingWithAnswer", { answer: last })
          : webhooksWording.text("webhooks.retrying");
  }
  return [formatTimeAgo(delivery.createdAt, now), tries, outcome].filter(Boolean).join(" · ");
}
