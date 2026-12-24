import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Field, FormError, Modal, TextArea, useToast } from "../../../../components/ui";
import { SelectionCheckbox } from "../../../../components/ui/SelectionCheckbox";
import { codeOf, messageFor } from "../../../../lib/errorCodes";
import { useWording } from "../../../../lib/wording/useWording";
import { refreshWording } from "../../../../lib/wording/wordingStore";
import * as wordingApi from "../api/wordingApi";
import type { WordingEntry } from "../api/types";
import { draftTextOf, RELEASE_NOTE_LIMIT } from "../lib/wordingLabels";
import { platformWording } from "../wording";
import { ChangeLines } from "./ChangeLines";

const TEXTS = ["publishBody", "published", "outdatedInRelease", "ownDrafts", "nothingToApprove", "noOtherApprover"] as const;

const isApprovable = ({ draft }: WordingEntry) => draft !== null && !draft.mine && !draft.outdated;

/** Another person's drafts, read and approved: what is ticked is published as the next release, and nothing else. */
export function ApproveWordingDialog({
  drafts,
  only,
  otherApprovers,
  liveVersion,
  nextVersion,
  onClose,
}: {
  drafts: WordingEntry[];
  /** The one draft to review; null for every draft waiting. */
  only: string | null;
  otherApprovers: number;
  liveVersion: number;
  nextVersion: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const words = useWording(platformWording, TEXTS);
  // Held as they were opened: a refetch behind the dialog must not change what is being approved while it is read.
  const [shown, setShown] = useState(() => drafts.filter((entry) => only === null || entry.key === only));
  const [ticked, setTicked] = useState<ReadonlySet<string>>(
    () => new Set(shown.filter(isApprovable).map((entry) => entry.key)),
  );
  // One change's own reason is the release's, until it is written over.
  const [note, setNote] = useState(() => {
    const [first, ...rest] = shown.filter((entry) => ticked.has(entry.key));
    return first && rest.length === 0 ? (first.draft?.note ?? "") : "";
  });
  const [formError, setFormError] = useState<string | null>(null);

  const toApprove = shown.filter((entry) => !entry.draft?.mine);
  const own = shown.filter((entry) => entry.draft?.mine);
  const approved = toApprove.filter((entry) => ticked.has(entry.key));

  const showAsTheyAreNow = async () => {
    const { entries } = await queryClient.fetchQuery({
      queryKey: wordingApi.WORDING_ENTRIES_KEY,
      queryFn: ({ signal }) => wordingApi.listEntries(signal),
      staleTime: 0,
    });
    const now = entries.filter((entry) => entry.draft !== null && (only === null || entry.key === only));
    const readAt = new Map(shown.map((entry) => [entry.key, entry.draft?.updatedAt]));
    setShown(now);
    const isUnchanged = ({ key, draft }: WordingEntry) => draft?.updatedAt === readAt.get(key);
    setTicked((held) => new Set(now.filter((entry) => held.has(entry.key) && isUnchanged(entry)).map((entry) => entry.key)));
  };

  const publish = useMutation({
    mutationFn: () =>
      wordingApi.publish(
        note.trim(),
        approved.flatMap(({ key, draft }) => (draft ? [{ key, updatedAt: draft.updatedAt }] : [])),
      ),
    onSuccess: (release) => {
      void queryClient.invalidateQueries({ queryKey: wordingApi.WORDING_KEY });
      // This tab, too, reads the new wording now rather than at its next check.
      void refreshWording().catch(() => undefined);
      toast.success(words.published({ version: release.version }));
      onClose();
    },
    onError: async (error) => {
      const code = codeOf(error);
      if (code === "WORDING_DRAFTS_MOVED_ON") {
        try {
          await showAsTheyAreNow();
        } catch (unread) {
          setFormError(messageFor(unread));
          return;
        }
      }
      // The code dialog was closed without a code: nothing happened, and saying so again adds nothing.
      setFormError(code === "PLATFORM_STEP_UP_REQUIRED" ? null : messageFor(error));
    },
  });

  const handleTick = (key: string) =>
    setTicked((held) => {
      const next = new Set(held);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const linesOf = (entry: WordingEntry, isChoice: boolean) => (
    <ChangeLines
      key={entry.key}
      where={`${entry.page} › ${entry.area}`}
      textKey={entry.key}
      from={entry.servedText}
      to={draftTextOf(entry) ?? entry.servedText}
      meta={[entry.draft?.updatedBy ? `Written by ${entry.draft.updatedBy}` : null, entry.draft?.note ? `“${entry.draft.note}”` : null]
        .filter(Boolean)
        .join(" · ")}
      warning={entry.draft?.outdated ? words.outdatedInRelease() : undefined}
      tick={
        isChoice && (
          <SelectionCheckbox
            label={`Approve ${entry.page}, ${entry.area}`}
            checked={ticked.has(entry.key)}
            disabled={!isApprovable(entry) || publish.isPending}
            onChange={() => handleTick(entry.key)}
          />
        )
      }
    />
  );

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={() => approved.length > 0 && note.trim() && publish.mutate()}
      title={toApprove.length > 0 ? `Approve as release ${nextVersion}` : "Waiting for approval"}
      className="md:w-[640px]"
      footer={
        toApprove.length > 0 ? (
          <>
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={publish.isPending} disabled={!note.trim() || approved.length === 0}>
              Approve and publish {approved.length}
            </Button>
          </>
        ) : (
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      <FormError message={formError} />
      {toApprove.length > 0 ? (
        <>
          <p className="mb-4 text-body text-u-text2">{words.publishBody({ version: liveVersion })}</p>
          {toApprove.map((entry) => linesOf(entry, true))}
          <Field label="What this release changes">
            <TextArea
              rows={2}
              maxLength={RELEASE_NOTE_LIMIT}
              value={note}
              placeholder="Recorded with your name, for whoever reads the releases later"
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
        </>
      ) : (
        <p className="mb-4 text-body text-u-text2">{words.nothingToApprove()}</p>
      )}
      {own.length > 0 && (
        <section aria-label="Yours" className="mt-5">
          <h3 className="mb-1 text-body font-semibold text-u-text">Yours</h3>
          <p className="mb-2.5 text-body text-u-text2">{otherApprovers === 0 ? words.noOtherApprover() : words.ownDrafts()}</p>
          {own.map((entry) => linesOf(entry, false))}
        </section>
      )}
    </Modal>
  );
}
