import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, useToast } from "../../../components/ui";
import { messageFor } from "../../../lib/errorCodes";
import * as clientsApi from "../../clients/api/clientsApi";
import type { ClientDetail } from "../../clients/api/types";
import { CLIENT_NOTES_MAX, CLIENT_NOTES_TOO_LONG } from "../../clients/lib/clientNotes";
import { NoteEditor } from "../../notes/components/NoteEditor";
import { companyDirectoryWording } from "../wording";

/** What the team should know about this company: the one note its record has always held. */
export function CompanyNotesTab({
  client,
  unsaved,
  onUnsavedChange,
  readOnly,
}: {
  client: ClientDetail;
  /** What has been typed and not saved; null while the note is as the record holds it. */
  unsaved: string | null;
  onUnsavedChange: (draft: string | null) => void;
  readOnly: boolean;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const saved = client.notes ?? "";
  const draft = unsaved ?? saved;
  const tooLong = draft.trim().length > CLIENT_NOTES_MAX;

  const saving = useMutation({
    mutationFn: () =>
      clientsApi.updateClient(client.id, { name: client.name, notes: draft.trim(), notesFormat: "markdown" }),
    onSuccess: (updated) => {
      queryClient.setQueryData(clientsApi.clientKey(client.id), updated);
      onUnsavedChange(null);
      toast.success(companyDirectoryWording.text("drawer.noteSavedToast"));
    },
    onError: (error) => toast.error(messageFor(error)),
  });
  // Untouched notes are never sent: back as Markdown, a plain note's "- " and "1." would turn into lists.
  const canSave = !readOnly && draft !== saved && !tooLong && !saving.isPending;
  const save = () => canSave && saving.mutate();

  return (
    <div className="py-4">
      <div className="rounded-u-control border border-u-border p-2.5">
        <NoteEditor
          value={draft}
          format={unsaved === null ? client.notesFormat : "markdown"}
          onChange={onUnsavedChange}
          teammates={null}
          ariaLabel="Company notes"
          placeholder="Add a note about this company…"
          onSubmit={save}
          submitLabel="Save note"
          canSubmit={canSave}
          expandTitle={`Notes on ${client.name}`}
          variant="field"
          footer={
            <>
              {tooLong && (
                <p role="alert" className="mb-2 text-meta text-u-offlimits">
                  {CLIENT_NOTES_TOO_LONG}
                </p>
              )}
              <div className="flex justify-end">
                <Button size="xs" disabled={!canSave} loading={saving.isPending} onClick={save}>
                  Save note
                </Button>
              </div>
            </>
          }
        />
      </div>
    </div>
  );
}
