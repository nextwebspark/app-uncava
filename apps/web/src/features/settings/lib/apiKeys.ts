import { formatInstantDate, formatTimeAgo } from "../../../lib/format";
import type { ApiKey, ApiKeyKind, ApiKeyScope } from "../api/types";
import { settingsWording } from "../wording";

/** Lets a key reach the MCP server; it reads nothing by itself. */
export const MCP_SCOPE: ApiKeyScope = "mcp:use";

export interface ApiKeyScopeChoice {
  scope: ApiKeyScope;
  personalData: boolean;
  /** Changes data: offered only where an admin allows changes through keys, and ticks its read with it. */
  writes: boolean;
}

const read = (scope: ApiKeyScope, personalData = false): ApiKeyScopeChoice => ({
  scope,
  personalData,
  writes: false,
});

const write = (scope: ApiKeyScope, personalData = false): ApiKeyScopeChoice => ({
  scope,
  personalData,
  writes: true,
});

/** Every scope in the API's own order: the reads, then the writes, and `mcp:use` last. */
export const API_KEY_SCOPES: readonly ApiKeyScopeChoice[] = [
  read("projects:read"),
  read("companies:read"),
  read("candidates:read"),
  read("candidates.contacts:read", true),
  read("candidates.compensation:read", true),
  read("candidates.demographics:read", true),
  read("tasks:read"),
  read("documents:read", true),
  read("notes:read", true),
  read("people:read", true),
  read("meetings:read"),
  write("projects:write"),
  write("companies:write"),
  write("candidates:write"),
  write("tasks:write"),
  write("documents:write", true),
  write("notes:write", true),
  write("people:write"),
  write("meetings:write"),
  {
    scope: MCP_SCOPE,
    personalData: false,
    writes: false,
  },
];

/** What a key with this scope may do, in the words the form explains it with. */
export function scopeNoteOf(scope: ApiKeyScope): string {
  return settingsWording.text(`apiKeyScopes.${scope}`);
}

/** The wire's `SERVICE` is a "Workspace" key on screen. */
export const KIND_LABEL: Record<ApiKeyKind, string> = { PERSONAL: "Personal", SERVICE: "Workspace" };

export const DEFAULT_SCOPES: readonly ApiKeyScope[] = ["projects:read", "companies:read", "candidates:read"];

export const EXPIRY_CHOICES = [
  { days: 30, label: "In 30 days" },
  { days: 90, label: "In 90 days" },
  { days: 180, label: "In 180 days" },
  { days: 365, label: "In 1 year" },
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
  if (key.status === "REVOKED") return { label: "Revoked", tone: "revoked" };
  if (key.status === "EXPIRED") return { label: "Expired", tone: "expired" };
  const days = Math.ceil((new Date(key.expiresAt).getTime() - now.getTime()) / 86_400_000);
  if (days <= 0) return { label: "Expired", tone: "expired" };
  if (days <= EXPIRING_SOON_DAYS) {
    return { label: `Expires in ${days} ${days === 1 ? "day" : "days"}`, tone: "soon" };
  }
  return { label: "Active", tone: "active" };
}

/** "created 2 Sep 2026 · expires 1 Dec 2026", with whose key it is on the All view. */
export function metaLineOf(key: ApiKey, showOwner: boolean): string {
  const parts: string[] = [];
  if (showOwner && key.kind === "PERSONAL") parts.push(key.ownerName ?? "A former member");
  parts.push(
    `created ${formatInstantDate(key.createdAt)}` +
      (key.kind === "SERVICE" && key.createdByName ? ` by ${key.createdByName}` : ""),
  );
  if (key.status === "REVOKED") {
    parts.push(`revoked ${formatInstantDate(key.revokedAt)}` + (key.revokedByName ? ` by ${key.revokedByName}` : ""));
  } else {
    parts.push(`${key.status === "EXPIRED" ? "expired" : "expires"} ${formatInstantDate(key.expiresAt)}`);
  }
  return parts.join(" · ");
}

export function usageLineOf(key: ApiKey, now: Date = new Date()): string {
  if (!key.lastUsedAt) return "Never used";
  return `Last used ${formatTimeAgo(key.lastUsedAt, now)}${key.lastUsedIp ? ` from ${key.lastUsedIp}` : ""}`;
}


export function expiryDateAfter(days: number, now: Date = new Date()): string {
  const at = new Date(now.getTime() + days * 86_400_000);
  return formatInstantDate(at.toISOString()) ?? "";
}
