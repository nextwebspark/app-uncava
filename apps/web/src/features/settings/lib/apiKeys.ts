import { formatInstantDate, formatTimeAgo } from "../../../lib/format";
import type { ApiKey, ApiKeyKind, ApiKeyScope } from "../api/types";
import { settingsWording } from "../wording";

/** Lets a key reach the MCP server; it reads nothing by itself. */
export const MCP_SCOPE: ApiKeyScope = "mcp:use";

export interface ApiKeyScopeChoice {
  scope: ApiKeyScope;
  note: string;
  personalData: boolean;
  /** Changes data: offered only where an admin allows changes through keys, and ticks its read with it. */
  writes: boolean;
}

// The note is read when drawn: the scopes are listed at import, before the reader's language loads.
const read = (scope: ApiKeyScope, note: () => string, personalData = false): ApiKeyScopeChoice => ({
  scope,
  get note() {
    return note();
  },
  personalData,
  writes: false,
});
const write = (scope: ApiKeyScope, note: () => string, personalData = false): ApiKeyScopeChoice => ({
  scope,
  get note() {
    return note();
  },
  personalData,
  writes: true,
});

/** Every scope in the API's own order: the reads, then the writes, and `mcp:use` last. */
export const API_KEY_SCOPES: readonly ApiKeyScopeChoice[] = [
  read("projects:read", () => settingsWording.text("apiKeys.projectsReadNote")),
  read("companies:read", () => settingsWording.text("apiKeys.companiesReadNote")),
  read("candidates:read", () => settingsWording.text("apiKeys.candidatesReadNote")),
  read("candidates.contacts:read", () => settingsWording.text("apiKeys.candidatesContactsReadNote"), true),
  read("candidates.compensation:read", () => settingsWording.text("apiKeys.candidatesCompensationReadNote"), true),
  read("candidates.demographics:read", () => settingsWording.text("apiKeys.candidatesDemographicsReadNote"), true),
  read("tasks:read", () => settingsWording.text("apiKeys.tasksReadNote")),
  read("documents:read", () => settingsWording.text("apiKeys.documentsReadNote"), true),
  read("notes:read", () => settingsWording.text("apiKeys.notesReadNote"), true),
  read("people:read", () => settingsWording.text("apiKeys.peopleReadNote"), true),
  write("projects:write", () => settingsWording.text("apiKeys.projectsWriteNote")),
  write("companies:write", () => settingsWording.text("apiKeys.companiesWriteNote")),
  write("candidates:write", () => settingsWording.text("apiKeys.candidatesWriteNote")),
  write("tasks:write", () => settingsWording.text("apiKeys.tasksWriteNote")),
  write("documents:write", () => settingsWording.text("apiKeys.documentsWriteNote"), true),
  write("notes:write", () => settingsWording.text("apiKeys.notesWriteNote"), true),
  write("people:write", () => settingsWording.text("apiKeys.peopleWriteNote")),
  {
    scope: MCP_SCOPE,
    get note() { return settingsWording.text("apiKeys.letsAnAiAgentUse"); },
    personalData: false,
    writes: false,
  },
];

/** The wire's `SERVICE` is a "Workspace" key on screen. */
export const KIND_LABEL: Record<ApiKeyKind, string> = {
  get PERSONAL() { return settingsWording.text("apiKeys.personal"); },
  get SERVICE() { return settingsWording.text("apiKeys.workspace"); },
};

export const DEFAULT_SCOPES: readonly ApiKeyScope[] = ["projects:read", "companies:read", "candidates:read"];

export const EXPIRY_CHOICES = [
  { days: 30, get label() { return settingsWording.text("apiKeys.in30Days"); } },
  { days: 90, get label() { return settingsWording.text("apiKeys.in90Days"); } },
  { days: 180, get label() { return settingsWording.text("apiKeys.in180Days"); } },
  { days: 365, get label() { return settingsWording.text("apiKeys.in1Year"); } },
] as const;

/** A live key this close to its expiry is flagged, so whoever owns the tool makes the next one in time. */
const EXPIRING_SOON_DAYS = 14;

export type ApiKeyTone = "active" | "soon" | "expired" | "revoked";

export function isPersonalData(scope: ApiKeyScope): boolean {
  return API_KEY_SCOPES.some((choice) => choice.scope === scope && choice.personalData);
}

export function isWrite(scope: ApiKeyScope): boolean {
  return API_KEY_SCOPES.some((choice) => choice.scope === scope && choice.writes);
}

/** The read a write brings with it: `notes:write` ticks `notes:read`. */
export function readOf(scope: ApiKeyScope): ApiKeyScope | null {
  if (!isWrite(scope)) return null;
  const implied = scope.replace(/:write$/, ":read");
  return API_KEY_SCOPES.some((choice) => choice.scope === implied) ? (implied as ApiKeyScope) : null;
}

/** A scope as a chip: personal data in the off-limits tone, a write and `mcp:use` in the accent, the rest plain. */
export function scopeChipClass(scope: ApiKeyScope): string {
  if (isPersonalData(scope)) return "bg-u-offlimits-tint text-u-offlimits";
  return scope === MCP_SCOPE || isWrite(scope) ? "bg-u-accent-tint text-u-accent" : "bg-u-surface text-u-text2";
}

/** A key holding only `mcp:use` would reach the MCP server and read nothing there. */
export function readsSomething(scopes: readonly ApiKeyScope[]): boolean {
  return scopes.some((scope) => scope !== MCP_SCOPE);
}

export function statusOf(key: ApiKey, now: Date = new Date()): { label: string; tone: ApiKeyTone } {
  if (key.status === "REVOKED") return { label: settingsWording.text("apiKeys.revoked"), tone: "revoked" };
  if (key.status === "EXPIRED") return { label: settingsWording.text("apiKeys.expired"), tone: "expired" };
  const days = Math.ceil((new Date(key.expiresAt).getTime() - now.getTime()) / 86_400_000);
  if (days <= 0) return { label: settingsWording.text("apiKeys.expired"), tone: "expired" };
  if (days <= EXPIRING_SOON_DAYS) {
    return { label: settingsWording.text("apiKeys.expiresInDays", { days }), tone: "soon" };
  }
  return { label: settingsWording.text("apiKeys.active"), tone: "active" };
}

/** "created 2 Sep 2026 · expires 1 Dec 2026", with whose key it is on the All view. */
export function metaLineOf(key: ApiKey, showOwner: boolean): string {
  const parts: string[] = [];
  if (showOwner && key.kind === "PERSONAL") parts.push(key.ownerName ?? settingsWording.text("apiKeys.aFormerMember"));
  const created = formatInstantDate(key.createdAt);
  parts.push(
    key.kind === "SERVICE" && key.createdByName
      ? settingsWording.text("apiKeys.createdByOn", { date: created, name: key.createdByName })
      : settingsWording.text("apiKeys.createdOn", { date: created }),
  );
  if (key.status === "REVOKED") {
    const revoked = formatInstantDate(key.revokedAt);
    parts.push(
      key.revokedByName
        ? settingsWording.text("apiKeys.revokedByOn", { date: revoked, name: key.revokedByName })
        : settingsWording.text("apiKeys.revokedOn", { date: revoked }),
    );
  } else {
    const date = formatInstantDate(key.expiresAt);
    parts.push(key.status === "EXPIRED" ? settingsWording.text("apiKeys.expiredOn", { date }) : settingsWording.text("apiKeys.expiresOn", { date }));
  }
  return parts.join(" · ");
}

export function usageLineOf(key: ApiKey, now: Date = new Date()): string {
  if (!key.lastUsedAt) return settingsWording.text("apiKeys.neverUsed");
  const timeAgo = formatTimeAgo(key.lastUsedAt, now);
  return key.lastUsedIp
    ? settingsWording.text("apiKeys.lastUsedFrom", { timeAgo, ip: key.lastUsedIp })
    : settingsWording.text("apiKeys.lastUsed", { timeAgo });
}


export function expiryDateAfter(days: number, now: Date = new Date()): string {
  const at = new Date(now.getTime() + days * 86_400_000);
  return formatInstantDate(at.toISOString()) ?? "";
}
