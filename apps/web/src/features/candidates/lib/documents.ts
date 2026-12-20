import type { PersonDocument, PersonDocumentCategory } from "../api/types";
import { compareCodes, formatNumber } from "../../../lib/language/format";
import { candidatesWording } from "../wording";

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

/** The picker's filter only; the server reads the bytes and decides. */
export const CV_ACCEPT = ".pdf,.doc,.docx,.odt,.rtf,.txt";
export const DOCUMENT_ACCEPT = `${CV_ACCEPT},.png,.jpg,.jpeg`;

export const DOCUMENT_CATEGORIES: {
  value: PersonDocumentCategory;
  label: string;
  className: string;
}[] = [
  { value: "cv", get label() { return candidatesWording.text("documents.cv"); }, className: "bg-u-accent-tint text-u-accent" },
  {
    value: "cover_letter",
    get label() { return candidatesWording.text("documents.coverLetter"); },
    className: "bg-u-adjacent-tint text-u-adjacent",
  },
  {
    value: "reference",
    get label() { return candidatesWording.text("documents.reference"); },
    className: "bg-u-direct-tint text-u-direct",
  },
  {
    value: "certificate",
    get label() { return candidatesWording.text("documents.certificate"); },
    className: "bg-u-chart-5/15 text-u-chart-5",
  },
  {
    value: "assessment",
    get label() { return candidatesWording.text("documents.assessment"); },
    className: "bg-u-inferred-tint text-u-inferred",
  },
  {
    value: "confidential_report",
    get label() { return candidatesWording.text("documents.confidentialReport"); },
    className: "bg-u-inferred-tint text-u-inferred",
  },
  {
    value: "other",
    get label() { return candidatesWording.text("documents.other"); },
    className: "bg-u-raised text-u-text2",
  },
  {
    value: "consent_evidence",
    get label() { return candidatesWording.text("documents.consentEvidence"); },
    className: "bg-u-direct-tint text-u-direct",
  },
];

/** What a researcher may file a document as: only Uncava makes a confidential report, and a file moved in stays. */
export const FILEABLE_CATEGORIES = DOCUMENT_CATEGORIES.filter((category) => category.value !== "confidential_report");

const OTHER = DOCUMENT_CATEGORIES[DOCUMENT_CATEGORIES.length - 1];

export function categoryOf(value: PersonDocumentCategory) {
  return DOCUMENT_CATEGORIES.find((category) => category.value === value) ?? OTHER;
}

/** A new version of a report keeps its category, so its held picker still names it. */
export function categoryChoicesFor(current: PersonDocumentCategory) {
  return FILEABLE_CATEGORIES.some((category) => category.value === current)
    ? FILEABLE_CATEGORIES
    : [...FILEABLE_CATEGORIES, categoryOf(current)];
}

/** `PersonDocumentCategory.guessFrom`, so the tray proposes what the server would have chosen. */
export function guessCategory(fileName: string): PersonDocumentCategory {
  const name = fileName.toLowerCase();
  if (/cover|motivation/.test(name)) return "cover_letter";
  if (/referen|recommendation/.test(name)) return "reference";
  if (/certificat|diploma|degree|transcript/.test(name)) return "certificate";
  if (/assessment|psychometric|hogan/.test(name)) return "assessment";
  if (/(^|[^a-z])(cv|resume|résumé|curriculum)([^a-z]|$)/.test(name)) return "cv";
  return "other";
}

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot < 0 ? "" : fileName.slice(dot + 1).toLowerCase();
}

/** The name Download as PDF saves under, as the server's Content-Disposition names it: `CV.docx` → `CV.pdf`. */
export function pdfFileNameOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return `${dot > 0 ? fileName.slice(0, dot) : fileName}.pdf`;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return candidatesWording.text("documents.megabytes", { size: formatNumber(bytes / (1024 * 1024), { maximumFractionDigits: 1 }) });
  }
  return candidatesWording.text("documents.kilobytes", { size: Math.max(1, Math.round(bytes / 1024)) });
}

export type UploadPlan =
  | { kind: "version"; document: PersonDocument; next: number }
  | { kind: "new"; sameNameAs: PersonDocument | null };

/**
 * What the server will make of a file: the next version of the document whose latest file has the same
 * name, ignoring case, unless the upload asks to be kept apart.
 */
export function planUpload(
  fileName: string,
  documents: readonly PersonDocument[],
  asNewDocument: boolean,
): UploadPlan {
  const name = fileName.trim().toLowerCase();
  const match =
    documents.find((document) => document.versions[0]?.fileName.trim().toLowerCase() === name) ?? null;
  if (match && !asNewDocument) {
    return { kind: "version", document: match, next: match.versions[0].versionNo + 1 };
  }
  return { kind: "new", sameNameAs: match };
}

/** The cards grouped by category in the picker's order, CV first; the primary CV, then the latest upload. */
export function groupDocuments(
  documents: readonly PersonDocument[],
): { category: (typeof DOCUMENT_CATEGORIES)[number]; documents: PersonDocument[] }[] {
  const latest = (document: PersonDocument) => document.versions[0]?.uploadedAt ?? document.updatedAt;
  return DOCUMENT_CATEGORIES.map((category) => ({
    category,
    documents: documents
      .filter((document) => document.category === category.value)
      .sort((a, b) => Number(b.primaryCv) - Number(a.primaryCv) || compareCodes(latest(b), latest(a))),
  })).filter((group) => group.documents.length > 0);
}
