export type WordingKind = "error" | "toast" | "empty-state" | "description" | "help" | "dialog" | "banner" | "email" | "report";
export type WordingSurface = "SCREENS" | "EMAILS" | "REPORTS";
export type WordingStatus = "SHIPPED" | "EDITED" | "SHIPPED_TEXT_CHANGED" | "EDIT_SET_ASIDE";

/**
 * An unpublished edit. `text` null puts the shipped text back; `outdated` must be saved again before publishing; `mine`
 * was written by the reader, so someone else approves it.
 */
export interface WordingDraft {
  text: string | null;
  note: string | null;
  updatedBy: string | null;
  updatedAt: string;
  outdated: boolean;
  mine: boolean;
}

export interface WordingEntry {
  key: string;
  page: string;
  area: string;
  kind: WordingKind;
  surface: WordingSurface;
  shippedText: string;
  liveText: string | null;
  servedText: string;
  status: WordingStatus;
  placeholders: string[];
  maxLength: number;
  draft: WordingDraft | null;
  lastChangedVersion: number | null;
  lastChangedBy: string | null;
  lastChangedAt: string | null;
}

export interface WordingEntries {
  liveVersion: number;
  /** How many other people can approve what the reader writes. */
  otherApprovers: number;
  entries: WordingEntry[];
}

export interface WordingHistoryLine {
  version: number;
  from: string;
  to: string;
  note: string;
  writtenBy: string | null;
  publishedBy: string | null;
  publishedAt: string;
}

export interface WordingChange {
  key: string;
  from: string;
  to: string;
  writtenBy: string | null;
}

export interface WordingReleaseSummary {
  version: number;
  note: string;
  changeCount: number;
  publishedBy: string | null;
  publishedAt: string;
  live: boolean;
}

export interface WordingRelease {
  version: number;
  note: string;
  publishedBy: string | null;
  publishedAt: string;
  live: boolean;
  changes: WordingChange[];
}
