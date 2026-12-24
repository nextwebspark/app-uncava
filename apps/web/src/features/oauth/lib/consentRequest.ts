import type { ApiKeyScope } from "../../settings/api/types";
import type { ClientIdentity, ConsentContext } from "../api/types";
import { connectAppWording } from "../wording";

type ConsentRowNote = Parameters<typeof connectAppWording.text>[0];

/** One subject on the consent screen: what reading it covers, and what changing it allows where changes are offered. */
export interface ConsentRow {
  label: string;
  read: ApiKeyScope;
  change: ApiKeyScope | null;
  note: ConsentRowNote;
  changeNote: ConsentRowNote | null;
  personalData: boolean;
  /** Its change reaches someone outside Uncava: the executive gets the calendar invite. */
  sendsInvites: boolean;
}

/** In the API's order. No row offers a removal, and none changes documents: no MCP tool files one. */
export const CONSENT_ROWS: readonly ConsentRow[] = [
  row("Positions", "projects:read", "projects:write", "consentRows.positions", "consentRows.positionsChange"),
  row("Companies", "companies:read", "companies:write", "consentRows.companies", "consentRows.companiesChange"),
  row("Executives", "candidates:read", "candidates:write", "consentRows.executives", "consentRows.executivesChange"),
  row("Tasks", "tasks:read", "tasks:write", "consentRows.tasks", "consentRows.tasksChange"),
  {
    ...row("Meetings", "meetings:read", "meetings:write", "consentRows.meetings", "consentRows.meetingsChange"),
    sendsInvites: true,
  },
  row("Talent pool", "people:read", "people:write", "consentRows.talentPool", "consentRows.talentPoolChange"),
  personal(row("Notes", "notes:read", "notes:write", "consentRows.notes", "consentRows.notesChange")),
  personal(row("Documents", "documents:read", null, "consentRows.documents", null)),
  personal(row("Contact details", "candidates.contacts:read", null, "consentRows.contactDetails", null)),
  personal(row("Compensation", "candidates.compensation:read", null, "consentRows.compensation", null)),
  personal(row("Gender and nationality", "candidates.demographics:read", null, "consentRows.demographics", null)),
];

function row(
  label: string,
  read: ApiKeyScope,
  change: ApiKeyScope | null,
  note: ConsentRowNote,
  changeNote: ConsentRowNote | null,
): ConsentRow {
  return { label, read, change, note, changeNote, personalData: false, sendsInvites: false };
}

function personal(consentRow: ConsentRow): ConsentRow {
  return { ...consentRow, personalData: true };
}

/** The AI client's request as it arrived, or the error the authorization server sent the browser here with. */
export type ClientRequest =
  | { kind: "request"; params: URLSearchParams; clientId: string; redirectUri: string | null; scope: string | null }
  | { kind: "error"; code: string };

export function readClientRequest(search: string): ClientRequest {
  const params = new URLSearchParams(search);
  const error = params.get("error");
  if (error) return { kind: "error", code: error };
  const clientId = params.get("client_id");
  if (!clientId) return { kind: "error", code: "invalid_request" };
  // Ours to set from the picker, never the caller's.
  params.delete("workspace_id");
  return { kind: "request", params, clientId, redirectUri: params.get("redirect_uri"), scope: params.get("scope") };
}

/** The rows the app asked for: their read, their change, or both. */
export function offeredRows(requested: readonly ApiKeyScope[]): ConsentRow[] {
  return CONSENT_ROWS.filter(
    ({ read, change }) => requested.includes(read) || (change !== null && requested.includes(change)),
  );
}

/** Whether the app asked to change anything, whatever the workspace then allows. */
export function asksForChanges(requested: readonly ApiKeyScope[]): boolean {
  return CONSENT_ROWS.some(({ change }) => change !== null && requested.includes(change));
}

/** What the screen ticks first: every read asked for but personal data, which the person opts into, and no change. */
export function initialScopes(requested: readonly ApiKeyScope[]): ApiKeyScope[] {
  return CONSENT_ROWS.filter(({ read, personalData }) => !personalData && requested.includes(read)).map(
    ({ read }) => read,
  );
}

/** Unticking a read clears its change: the app never changes what it cannot read back. */
export function toggleRead(ticked: readonly ApiKeyScope[], consentRow: ConsentRow): ApiKeyScope[] {
  if (!ticked.includes(consentRow.read)) return [...ticked, consentRow.read];
  return ticked.filter((scope) => scope !== consentRow.read && scope !== consentRow.change);
}

/** Ticking a change ticks its read. */
export function toggleChange(ticked: readonly ApiKeyScope[], consentRow: ConsentRow): ApiKeyScope[] {
  const { read, change } = consentRow;
  if (change === null) return [...ticked];
  if (ticked.includes(change)) return ticked.filter((scope) => scope !== change);
  return [...ticked.filter((scope) => scope !== read), read, change];
}

/**
 * What Allow sends: the reads ticked, then the changes where the workspace lets AI apps make them, each only if the app
 * asked for it. A change whose read the app did not ask for still brings it: the server adds it.
 */
export function grantedScopes(
  ticked: readonly ApiKeyScope[],
  requested: readonly ApiKeyScope[],
  changesAllowed: boolean,
): ApiKeyScope[] {
  const sent = (scope: ApiKeyScope | null): scope is ApiKeyScope =>
    scope !== null && ticked.includes(scope) && requested.includes(scope);
  const reads = CONSENT_ROWS.map(({ read }) => read).filter(sent);
  const changes = changesAllowed ? CONSENT_ROWS.map(({ change }) => change).filter(sent) : [];
  return [...reads, ...changes];
}

/** How a redirect back to the client reads: a code, the person's own no, or a refusal by the server. */
export function outcomeOf(redirectUri: string): "granted" | "denied" | "failed" {
  const params = new URL(redirectUri).searchParams;
  if (params.has("code")) return "granted";
  return params.get("error") === "access_denied" ? "denied" : "failed";
}

/** What the screen says once the server has answered; `scopes` is what was sent. */
export type ConsentOutcome =
  | { kind: "allowed"; workspaceName: string; scopes: ApiKeyScope[] }
  | { kind: "denied" }
  | { kind: "notConnected" }
  | { kind: "error"; code: string };

/**
 * The answer read against the button pressed: only a Deny reads an `access_denied` as the person's own no — after
 * Allow it is the server refusing (a membership ended in between), and the app is not connected.
 */
export function consentOutcomeOf(
  redirectUri: string,
  choice: "allow" | "deny",
  workspaceName: string,
  granted: ApiKeyScope[],
): ConsentOutcome {
  const result = outcomeOf(redirectUri);
  if (result === "granted") return { kind: "allowed", workspaceName, scopes: granted };
  if (result === "denied" && choice === "deny") return { kind: "denied" };
  return { kind: "notConnected" };
}

/** "positions, companies and executives": what was granted to read, a change reading what it changes too. */
export function readSummary(scopes: readonly ApiKeyScope[]): string {
  const read = CONSENT_ROWS.filter(
    ({ read, change }) => scopes.includes(read) || (change !== null && scopes.includes(change)),
  );
  return listOf(read.map(({ label }) => label.toLowerCase()));
}

/** "tasks and notes", or null when nothing was granted to change. */
export function changeSummary(scopes: readonly ApiKeyScope[]): string | null {
  const changed = CONSENT_ROWS.filter(({ change }) => change !== null && scopes.includes(change));
  return changed.length === 0 ? null : listOf(changed.map(({ label }) => label.toLowerCase()));
}

function listOf(words: string[]): string {
  if (words.length === 0) return "nothing";
  if (words.length === 1) return words[0];
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** The one line under the app's name that says how Uncava knows it. */
export function clientSubtitle(context: ConsentContext): string {
  if (context.clientHost) return context.clientHost;
  if (context.clientKind === "DCR") return "Registered itself";
  return hostOf(context.clientUri) ?? context.redirectHost;
}

/** The apps whose own mark we draw, by the host their metadata document is served from. */
const KNOWN_CLIENT_HOSTS = { "claude.ai": "claude", "chatgpt.com": "chatgpt" } as const;

/** What the app's tile shows besides its letter. */
export type ClientLogo =
  | { kind: "mark"; mark: (typeof KNOWN_CLIENT_HOSTS)[keyof typeof KNOWN_CLIENT_HOSTS] }
  | { kind: "url"; url: string };

/**
 * Only for an app the server verified. Claude's or ChatGPT's own mark for a metadata document on their host — a URL
 * prefix we list, so the host is proven, not typed; else the https logo a verified app publishes. A self-registered app
 * naming itself "Claude" gets neither: it could name anyone's logo, and its image URL would be fetched from the page.
 */
export function clientLogoOf(client: ClientIdentity): ClientLogo | null {
  if (!client.verified) return null;
  if (client.clientKind === "CIMD" && client.clientHost) {
    const mark = KNOWN_CLIENT_HOSTS[client.clientHost as keyof typeof KNOWN_CLIENT_HOSTS];
    if (mark) return { kind: "mark", mark };
  }
  const url = httpsOrNull(client.logoUri);
  return url ? { kind: "url", url } : null;
}

function httpsOrNull(uri: string | null): string | null {
  if (!uri) return null;
  try {
    return new URL(uri).protocol === "https:" ? uri : null;
  } catch {
    return null;
  }
}

function hostOf(uri: string | null): string | null {
  if (!uri) return null;
  try {
    return new URL(uri).host;
  } catch {
    return null;
  }
}

/** Keyed on the authorization server's OAuth error or our own problem code; never on a description. */
export function refusalMessage(code: string): string {
  switch (code) {
    case "OAUTH_CLIENT_NOT_FOUND":
    case "invalid_client":
    case "unauthorized_client":
      return connectAppWording.text("consentRequest.theAppIsntOneUncava");
    case "OAUTH_REQUEST_NOT_FOUND":
      return connectAppWording.text("consentRequest.thisRequestHasExpiredOr");
    case "invalid_scope":
      return connectAppWording.text("consentRequest.theAppAskedForAccess");
    case "server_error":
    case "temporarily_unavailable":
    case "INTERNAL_ERROR":
      return connectAppWording.text("consentRequest.uncavaCouldntCompleteTheConnection");
    default:
      return connectAppWording.text("consentRequest.theAppsRequestWasIncomplete");
  }
}
