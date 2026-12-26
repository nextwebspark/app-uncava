import { defineWording, type WordingEntrySpec } from "../../../lib/wording/wording";
import type { BundleProblemCode } from "./api/types";

/** Platform → Migrations: what the check says is wrong with a bundle, keyed by the problem's code. */
export const migrationWording = defineWording(
  "platform.migrations",
  { page: "Platform", area: "Migrations" },
  {
    NOT_A_BUNDLE: { kind: "error", text: "Not a zip file" },
    UNSAFE_PATH: { kind: "error", text: "A path that leaves the bundle" },
    DUPLICATE_ENTRY: { kind: "error", text: "The same file appears twice in the zip" },
    MISSING_MANIFEST: { kind: "error", text: "No manifest.json" },
    MANIFEST_TOO_LARGE: { kind: "error", text: "The manifest is larger than 1 MB" },
    UNKNOWN_ENTITY: { kind: "error", text: "Not a kind of record the format has" },
    MISSING_FILE: { kind: "error", text: "The manifest names a file the zip does not hold" },
    UNLISTED_FILE: { kind: "error", text: "The zip holds this file, but the manifest does not name it" },
    COUNT_MISMATCH: { kind: "error", text: "The manifest's count is not the number of records" },
    NOT_JSON: { kind: "error", text: "Not a JSON record" },
    LINE_TOO_LONG: { kind: "error", text: "A record longer than 4 MB" },
    MISSING_FIELD: { kind: "error", text: "Missing" },
    UNKNOWN_FIELD: { kind: "error", text: "Not a field this record has; put it in extra" },
    WRONG_TYPE: { kind: "error", text: "The wrong kind of value" },
    NOT_ALLOWED_VALUE: { kind: "error", text: "Not one of the values the field takes" },
    TOO_SHORT: { kind: "error", text: "Shorter than the field takes" },
    TOO_LONG: { kind: "error", text: "Longer than the field takes" },
    BAD_FORMAT: { kind: "error", text: "Not in the field's format: a date and time with its offset, or a date" },
    DUPLICATE_ID: { kind: "error", text: "The same id appears twice" },
    UNRESOLVED_REFERENCE: { kind: "error", text: "Points at no record in the bundle" },
    MISSING_ATTACHMENT: { kind: "error", text: "Its file is not in attachments/" },
    UNUSED_ATTACHMENT: { kind: "error", text: "No record names this file" },
    ATTACHMENT_SIZE_MISMATCH: { kind: "error", text: "Its file in attachments/ is a different size" },
    ATTACHMENT_CHECKSUM_MISMATCH: { kind: "error", text: "Its file in attachments/ has a different checksum" },
  } satisfies Record<BundleProblemCode, WordingEntrySpec>,
);

/** The rest of one migration's page: what is kept of the firm's export, and what deleting takes. */
export const migrationPageWording = defineWording(
  "platform.migrationPage",
  { page: "Platform", area: "Migrations" },
  {
    exportKept: {
      kind: "help",
      text: "The file is kept encrypted for this migration until another file replaces it or the migration is deleted. Nobody outside Uncava's migration team can open it.",
    },
    deleteWhatGoes: {
      kind: "dialog",
      text: "The firm's export, everything read from it and the sandbox are deleted. This cannot be undone.",
    },
    deleteWhatStays: { kind: "dialog", text: "The firm's own workspace, {firm}, does not change." },
    deleted: { kind: "toast", text: "{ref} was deleted" },
  },
);

/** The Map step: what each tab says under its table, and why the dry run waits. */
export const mapWording = defineWording(
  "platform.migrationMap",
  { page: "Platform", area: "Migrations" },
  {
    keepInRecord: { kind: "description", text: "Keep in the record only" },
    skipTag: { kind: "description", text: "Skip, keep in the record only" },
    fieldsFootnote: {
      kind: "help",
      text: "A field you keep out still travels with the record, so nothing is lost; it can be given a home later.",
    },
    oneFieldNotShown: { kind: "help", text: "1 more field is not listed and travels with its record." },
    fieldsNotShown: { kind: "help", text: "{count} more fields are not listed and travel with their records." },
    stagesFootnote: {
      kind: "help",
      text: "Stages are this workspace's own, from Settings → Pipeline stages. A status with no stage blocks the dry run.",
    },
    peopleFootnote: {
      kind: "help",
      text: "An address is read here to match a colleague, and never stored. A former colleague has no account and cannot sign in: their name is kept on what they wrote.",
    },
    startDryRun: { kind: "description", text: "Start the dry run" },
    mapFirst: { kind: "help", text: "Map every status and user first" },
    dryRunLater: { kind: "help", text: "The dry run comes in the next part" },
  },
);
