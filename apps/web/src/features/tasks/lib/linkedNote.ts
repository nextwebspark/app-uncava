import { formatInstantDate } from "../../../lib/format";
import type { TaskNote } from "../api/types";
import { tasksWording } from "../wording";

/** "From a call note · 03 Oct 2026". */
export function fromNoteLabel(note: TaskNote): string {
  const date = formatInstantDate(note.writtenAt);
  return tasksWording.text("linkedNote.fromNote", { note: note.kind, dated: date ? "yes" : "no", date: date ?? "" });
}

/** "Linked to a call note · 03 Oct 2026". */
export function linkedNoteLabel(note: TaskNote): string {
  const date = formatInstantDate(note.writtenAt);
  return tasksWording.text("linkedNote.linkedToNote", { note: note.kind, dated: date ? "yes" : "no", date: date ?? "" });
}
