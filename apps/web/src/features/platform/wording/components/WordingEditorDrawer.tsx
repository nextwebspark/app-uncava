import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LeaveGuard } from "../../../../components/layout/LeaveGuard";
import { Button, Field, FormError, LinesSkeleton, TextArea, useToast } from "../../../../components/ui";
import { ConfirmDialog } from "../../../../components/ui/ConfirmDialog";
import { Drawer, DrawerFooter } from "../../../../components/ui/Drawer";
import { PanelCloseButton } from "../../../../components/ui/PanelCloseButton";
import { cn } from "../../../../lib/cn";
import { formatInstantDate, formatInstantDateTime } from "../../../../lib/datetime/format";
import { codeOf, messageFor } from "../../../../lib/errorCodes";
import { fieldErrorsFrom } from "../../../../lib/formErrors";
import { useWording } from "../../../../lib/wording/useWording";
import * as wordingApi from "../api/wordingApi";
import type { WordingEntry } from "../api/types";
import {
  DRAFT_NOTE_LIMIT,
  insertPlaceholder,
  KIND_LABELS,
  placeholderHint,
  placeholderProblems,
  previewsOf,
  statusOf,
} from "../lib/wordingLabels";
import { platformWording } from "../wording";
import { WordingPill } from "./WordingPill";

const TEXTS = [
  "plainTextHint",
  "shippedChanged",
  "setAside",
  "outdatedDraft",
  "emailFrame",
  "draftSaved",
  "draftDiscarded",
  "sameTextElsewhere",
  "unsavedEdit",
] as const;

/** One text: what shipped, what serves, and the draft a super admin is writing, with its preview and history. */
export function WordingEditorDrawer({
  entry,
  sameText,
  onOpen,
  onReview,
  onClose,
}: {
  entry: WordingEntry;
  /** The other texts that say exactly this now: rewording one leaves them as they are. */
  sameText: WordingEntry[];
  onOpen: (key: string) => void;
  /** Opens Review and publish once the draft is saved; absent for someone who may not publish. */
  onReview?: () => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const words = useWording(platformWording, TEXTS);
  const current = entry.draft ? (entry.draft.text ?? entry.shippedText) : entry.servedText;
  const [text, setText] = useState(current);
  const [note, setNote] = useState(entry.draft?.note ?? "");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  // Held while the reader is asked about what they typed: a click beside the drawer used to drop it unasked.
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const selection = useRef<{ start: number; end: number } | null>(null);
  const [caret, setCaret] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (caret === null) return;
    field.current?.focus();
    field.current?.setSelectionRange(caret, caret);
    setCaret(null);
  }, [caret]);

  const history = useQuery({
    queryKey: wordingApi.WORDING_HISTORY_KEY(entry.key),
    queryFn: ({ signal }) => wordingApi.getHistory(entry.key, signal),
  });

  // Closing pops the history entry that opened the drawer. A save that landed after Back had already closed it popped a
  // second one, which left the Wording page.
  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  const settled = (message: string) => {
    void queryClient.invalidateQueries({ queryKey: wordingApi.WORDING_KEY });
    toast.success(message);
    if (isOpen.current) onClose();
  };
  const refused = (error: unknown) => {
    const { fields, formMessage } = fieldErrorsFrom<"text">(error, { text: "text" });
    setFieldError(fields.text ?? null);
    setFormError(codeOf(error) === "PLATFORM_STEP_UP_REQUIRED" ? null : fields.text ? null : formMessage);
  };
  const save = useMutation({
    mutationFn: (_: { thenReview: boolean }) => {
      const trimmed = text.trim();
      return wordingApi.saveDraft(entry.key, trimmed === entry.shippedText ? null : trimmed, note.trim());
    },
    onSuccess: async (_, { thenReview }) => {
      if (!thenReview) {
        settled(words.draftSaved());
        return;
      }
      // Publishing sends every draft, so the review opens only on lists read after this save, never on older ones.
      try {
        await Promise.all(
          [wordingApi.WORDING_ENTRIES_KEY, wordingApi.WORDING_RELEASES_KEY].map((queryKey) =>
            queryClient.invalidateQueries({ queryKey }, { throwOnError: true }),
          ),
        );
      } catch {
        settled(words.draftSaved());
        return;
      }
      if (!isOpen.current) return;
      onClose();
      onReview?.();
    },
    onError: refused,
  });
  const discard = useMutation({
    mutationFn: () => wordingApi.discardDraft(entry.key),
    onSuccess: () => settled(words.draftDiscarded()),
    onError: refused,
  });

  const { missing, extra } = placeholderProblems(entry, text);
  const tooLong = text.trim().length > entry.maxLength;
  // What the server would store and whether it would take it (PlatformWordingService.changesNothing): a save that
  // changes nothing is refused there, except re-checking an edit the shipped text moved under, or an outdated draft.
  const trimmed = text.trim();
  const stored = trimmed === entry.shippedText ? null : trimmed;
  const changesNothing = entry.liveText === null ? stored === null : stored !== null && stored === entry.liveText && entry.status === "EDITED";
  const sameAsDraft = entry.draft !== null && stored === entry.draft.text;
  const changesNote = entry.draft !== null && note.trim() !== (entry.draft.note ?? "");
  const saveHeld =
    !trimmed || tooLong || missing.length > 0 || extra.length > 0 || changesNothing ||
    (sameAsDraft && !changesNote && !entry.draft?.outdated);
  const placeholderLine =
    missing.length > 0
      ? `Keep ${missing.map((name) => `{${name}}`).join(" and ")} exactly as written. It is filled in for each reader.`
      : extra.length > 0
        ? `Take out ${extra.map((name) => `{${name}}`).join(" and ")}: only the words this text shipped with are filled in.`
        : null;
  const status = statusOf(entry);
  // One reading unless the workspace's own words make it two.
  const bothModes = previewsOf(text);
  const previews = bothModes[0].text === bothModes[1].text ? bothModes.slice(0, 1) : bothModes;
  const isDirty = text !== current || note !== (entry.draft?.note ?? "");
  const isWriting = save.isPending || discard.isPending;
  const leave = (go: () => void) => {
    if (isWriting) return;
    if (isDirty) setLeaving({ go });
    else go();
  };
  const handleClose = () => leave(onClose);
  const handleReset = () => {
    setText(entry.shippedText);
    setFieldError(null);
    // The cursor's place was in the text just replaced.
    selection.current = null;
  };
  const handleInsert = (name: string) => {
    const at = selection.current ?? { start: text.length, end: text.length };
    const inserted = insertPlaceholder(text, name, at.start, at.end);
    setText(inserted.text);
    setFieldError(null);
    setCaret(inserted.caret);
    selection.current = { start: inserted.caret, end: inserted.caret };
  };

  return (
    <Drawer open onClose={handleClose} label={`${entry.page}, ${entry.area}`} wide>
      <LeaveGuard hasUnsavedChanges={isDirty} />
      <PanelCloseButton onClose={handleClose} />
      <div className="flex-none border-b border-u-border px-5 py-4 pr-12">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lead font-semibold">
            {entry.page} › {entry.area}
          </h2>
          <WordingPill tone={status.tone}>{status.label}</WordingPill>
        </div>
        <div className="mt-0.5 break-all font-u-num text-xs text-u-text3">
          {entry.key} · {KIND_LABELS[entry.kind]}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {entry.status === "SHIPPED_TEXT_CHANGED" && <Banner>{words.shippedChanged()}</Banner>}
        {entry.status === "EDIT_SET_ASIDE" && <Banner>{words.setAside()}</Banner>}
        {entry.draft?.outdated && <Banner>{words.outdatedDraft()}</Banner>}
        <FormError message={formError} />

        <Label>Shipped text</Label>
        <p className="rounded-md bg-u-sunken px-3 py-2 text-body text-u-text2">{entry.shippedText}</p>
        {entry.liveText !== null && (
          <>
            <Label>
              {entry.lastChangedAt
                ? `Live now · release ${entry.lastChangedVersion} · ${formatInstantDate(entry.lastChangedAt)} · ${entry.lastChangedBy ?? "Former member"}`
                : "Live now"}
            </Label>
            <p className="rounded-md bg-u-inferred-tint px-3 py-2 text-body text-u-text">{entry.liveText}</p>
          </>
        )}

        <div className="mt-4" />
        <Field label="Your wording" error={fieldError ?? placeholderLine ?? undefined}>
          <TextArea
            ref={field}
            rows={entry.kind === "email" ? 5 : 3}
            value={text}
            readOnly={isWriting}
            invalid={!!fieldError || !!placeholderLine || tooLong}
            onChange={(event) => {
              setText(event.target.value);
              setFieldError(null);
            }}
            onSelect={({ currentTarget }) => {
              selection.current = { start: currentTarget.selectionStart, end: currentTarget.selectionEnd };
            }}
          />
        </Field>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {entry.placeholders.length > 0 && <span className="text-xs text-u-text3">Insert</span>}
          {entry.placeholders.map((name) => (
            <button
              key={name}
              type="button"
              title={placeholderHint(name)}
              disabled={isWriting}
              onClick={() => handleInsert(name)}
              className="rounded-full border border-u-border-strong px-2 py-0.5 font-u-num text-xs text-u-accent hover:border-u-accent"
            >
              {`{${name}}`}
            </button>
          ))}
          <span className={tooLong ? "ml-auto font-u-num text-xs text-u-offlimits" : "ml-auto font-u-num text-xs text-u-text3"}>
            {text.trim().length} / {entry.maxLength}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-u-text3">{words.plainTextHint()}</p>

        <Label>Preview</Label>
        {entry.kind === "email" ? (
          <>
            <div className="rounded-lg bg-u-sunken p-4">
              <div className="mx-auto max-w-[420px] rounded-md border border-u-border bg-u-surface px-5 py-4 text-body text-u-text">
                <div className="font-semibold">Uncava</div>
                <p className="mt-3">Hi Amara,</p>
                <p className="mt-2 rounded outline-2 outline-offset-2 outline-dashed outline-u-accent">{previews[0].text}</p>
              </div>
            </div>
            <p className="mt-1.5 text-xs text-u-text3">{words.emailFrame()}</p>
          </>
        ) : (
          <div className={cn("grid gap-2.5", previews.length > 1 && "md:grid-cols-2")}>
            {previews.map((preview) => (
              <div key={preview.mode} className="min-w-0">
                {previews.length > 1 && <div className="mb-1 text-xs text-u-text3">{preview.mode}</div>}
                <div className="rounded-lg border border-u-border-strong bg-u-sunken px-3 py-2.5 text-body font-medium text-u-text">
                  {preview.text}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4" />
        <Field label="Change note">
          <TextArea
            rows={2}
            maxLength={DRAFT_NOTE_LIMIT}
            value={note}
            readOnly={isWriting}
            placeholder="Why this wording, for whoever reads the history later"
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>

        {sameText.length > 0 && (
          <>
            <Label>Also says this</Label>
            <p className="mb-1.5 text-xs text-u-text3">{words.sameTextElsewhere()}</p>
            <ul className="flex flex-wrap gap-1.5">
              {sameText.map((other) => (
                <li key={other.key}>
                  <button
                    type="button"
                    onClick={() => leave(() => onOpen(other.key))}
                    className="rounded-full border border-u-border-strong px-2.5 py-0.5 text-xs text-u-accent hover:border-u-accent"
                  >
                    {other.page} › {other.area}
                    {other.draft && " · Draft"}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <Label>History</Label>
        {history.isPending ? (
          <LinesSkeleton lines={2} />
        ) : history.isError ? (
          <FormError message={messageFor(history.error)} />
        ) : (
          <ul>
            {history.data.map((line) => (
              <li key={line.version} className="border-t border-u-border py-2.5">
                <p className="text-body text-u-text">{line.to}</p>
                <p className="mt-0.5 text-xs text-u-text3">
                  Release {line.version} · {line.publishedBy ?? "Former member"} · {formatInstantDateTime(line.publishedAt)} · “{line.note}”
                </p>
              </li>
            ))}
            <li className="border-t border-u-border py-2.5">
              <p className="text-body text-u-text">{entry.shippedText}</p>
              <p className="mt-0.5 text-xs text-u-text3">Shipped</p>
            </li>
          </ul>
        )}
      </div>
      <DrawerFooter>
        {text.trim() !== entry.shippedText && (
          <button type="button" disabled={isWriting} onClick={handleReset} className="text-body font-medium text-u-accent">
            Reset to shipped
          </button>
        )}
        <span className="flex-1" />
        {entry.draft && (
          <Button type="button" variant="secondary" loading={discard.isPending} disabled={isWriting} onClick={() => discard.mutate()}>
            Discard draft
          </Button>
        )}
        <Button
          type="button"
          variant={onReview ? "secondary" : "primary"}
          loading={save.isPending && !save.variables.thenReview}
          disabled={saveHeld || isWriting}
          onClick={() => save.mutate({ thenReview: false })}
        >
          Save draft
        </Button>
        {onReview && (
          <Button
            type="button"
            loading={save.isPending && save.variables.thenReview}
            disabled={saveHeld || isWriting}
            onClick={() => save.mutate({ thenReview: true })}
          >
            Save and review
          </Button>
        )}
      </DrawerFooter>
      <ConfirmDialog
        open={leaving !== null}
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setLeaving(null);
          leaving?.go();
        }}
        onClose={() => setLeaving(null)}
      >
        <p>{words.unsavedEdit()}</p>
      </ConfirmDialog>
    </Drawer>
  );
}

function Label({ children }: { children: string }) {
  return <div className="mb-1.5 mt-4 type-micro-label font-mono text-u-text3">{children}</div>;
}

function Banner({ children }: { children: string }) {
  return <p className="mb-3 rounded-lg border border-u-accent bg-u-accent-tint px-3 py-2 text-body text-u-text">{children}</p>;
}
