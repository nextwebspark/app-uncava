import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Icon, ICONS } from "../../../../components/layout/Icon";
import { Button, Field, FormError, Input, Modal, useToast } from "../../../../components/ui";
import { ConfirmDialog } from "../../../../components/ui/ConfirmDialog";
import { copyText } from "../../../../lib/clipboard";
import { confirmationNameMatches } from "../../../../lib/confirmationName";
import { codeOf, messageFor } from "../../../../lib/errorCodes";
import { saveBlob } from "../../../../lib/saveBlob";
import * as poolApi from "../../api/poolApi";
import type { PersonErasureConfirmation, PersonErasurePreview } from "../../api/types";
import { DataRequestFields, dataRequestOf, referenceProblemOf } from "./DataRequestFields";
import { candidatesWording } from "../../wording";

const SEND_IN_FLIGHT = "PERSON_ERASE_SEND_IN_FLIGHT";

/**
 * Deleting a person for good (`Candidates.dc.html`'s Delete person permanently), an admin's: what goes is read from
 * the server first, so the counts are the ones about to be deleted, and the name is typed back before the button
 * wakes. Refused while an email to them is sending, which would land after the delete. Once deleted, the letter
 * confirming it to them is offered once, since nothing keeps it.
 */
export function ErasePersonDialog({
  personId,
  fullName,
  onClose,
  onErased,
}: {
  personId: string;
  fullName: string;
  onClose: () => void;
  onErased: () => void;
}) {
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState("");
  const [suppress, setSuppress] = useState(true);
  const [reference, setReference] = useState("");
  const [typedReceivedOn, setTypedReceivedOn] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [letter, setLetter] = useState<PersonErasureConfirmation | null>(null);
  const preview = useQuery({
    queryKey: poolApi.ERASE_PREVIEW_KEY(personId),
    queryFn: ({ signal }) => poolApi.getErasePreview(personId, signal),
    staleTime: 0,
    enabled: letter === null,
  });
  const receivedOn = typedReceivedOn ?? preview.data?.requestedOn ?? "";
  const erasing = useMutation({
    mutationFn: () => poolApi.erasePerson(personId, typed, suppress, dataRequestOf(reference, receivedOn)),
    onSuccess: setLetter,
    onError: (failure) => {
      if (codeOf(failure) === SEND_IN_FLIGHT) {
        setSending(true);
        setError(null);
        return;
      }
      setError(messageFor(failure));
    },
  });

  const isBlocked = sending || preview.data?.blockedBy === SEND_IN_FLIGHT;

  if (letter) {
    const handleDone = () => {
      queryClient.removeQueries({ queryKey: poolApi.PERSON_RECORD_KEY(personId) });
      void queryClient.invalidateQueries({ queryKey: poolApi.POOL_KEY });
      onErased();
    };
    return <ErasureLetterModal fullName={fullName} letter={letter} onDone={handleDone} />;
  }

  return (
    <ConfirmDialog
      open
      title={candidatesWording.text("erasePersonDialog.deleteFullNamePermanently", { fullName })}
      confirmLabel={candidatesWording.text("erasePersonDialog.deletePermanently")}
      pending={erasing.isPending}
      confirmDisabled={
        preview.isPending ||
        preview.isError ||
        !confirmationNameMatches(fullName, typed) ||
        referenceProblemOf(reference, fullName) !== undefined
      }
      onConfirm={() => erasing.mutate()}
      onClose={onClose}
    >
      <FormError message={error ?? (preview.isError ? messageFor(preview.error) : null)} />
      <p>{candidatesWording.text("erasePersonDialog.everythingUncavaHoldsAboutThem")}</p>
      <span className="type-label mt-1 text-u-text3">{candidatesWording.text("erasePersonDialog.whatGoes")}</span>
      {preview.data && <WhatGoes preview={preview.data} />}
      <p className="text-note text-u-text3">
        {candidatesWording.text("erasePersonDialog.withThemTheirProfileContacts")}
      </p>
      <label className="mt-1 flex cursor-pointer items-start gap-2.5 rounded-u-card border border-u-border p-2.5">
        <input
          type="checkbox"
          checked={suppress}
          onChange={(event) => setSuppress(event.target.checked)}
          className="mt-0.5 accent-u-accent-solid"
        />
        <span className="flex flex-col">
          <span className="text-body font-medium text-u-text">
            {candidatesWording.text("erasePersonDialog.addToTheSuppressionList")}
          </span>
          <span className="text-note text-u-text3">
            {candidatesWording.text("erasePersonDialog.theirLinkedinProfileAndEmailAddresses")}
          </span>
        </span>
      </label>
      <DataRequestFields
        fullName={fullName}
        reference={reference}
        receivedOn={receivedOn}
        prefilled={typedReceivedOn === null && Boolean(preview.data?.requestedOn)}
        onReferenceChange={setReference}
        onReceivedOnChange={setTypedReceivedOn}
      />
      <p className="mt-1">
        {candidatesWording.rich("erasePersonDialog.typeBFullNameBTo", { fullName }, {
          b: (chunks) => <b className="font-semibold text-u-text">{chunks}</b>,
        })}
      </p>
      <Field label={candidatesWording.text("candidateFieldGroups.fullName")}>
        <Input value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoFocus />
      </Field>
      {isBlocked && (
        <div
          role="alert"
          className="flex gap-2.5 rounded-u-card border border-u-offlimits/35 bg-u-offlimits-tint px-3 py-2 text-note text-u-text2"
        >
          <Icon d={ICONS.warning} size={14} className="mt-0.5 flex-none text-u-offlimits" />
          <span>
            {candidatesWording.rich("erasePersonDialog.bAnEmailToThis", {}, {
              b: (chunks) => <b className="font-semibold text-u-offlimits">{chunks}</b>,
            })}
          </span>
        </div>
      )}
      <p className="text-note text-u-text3">{candidatesWording.text("erasePersonDialog.theAuditLogRecordsThe")}</p>
    </ConfirmDialog>
  );
}

/** The letter exists only in this response, so only its own button closes the dialog. */
function ErasureLetterModal({
  fullName,
  letter,
  onDone,
}: {
  fullName: string;
  letter: PersonErasureConfirmation;
  onDone: () => void;
}) {
  const toast = useToast();

  const handleCopy = async () => {
    toast(
      (await copyText(letter.text))
        ? candidatesWording.text("erasePersonDialog.letterCopiedToast")
        : candidatesWording.text("erasePersonDialog.couldntCopyDownloadItInsteadToast"),
    );
  };

  const handleDownload = () => saveBlob(new Blob([letter.html], { type: "text/html" }), letter.fileName);

  return (
    <Modal
      open
      onClose={onDone}
      dismissible={false}
      title={candidatesWording.text("erasePersonDialog.fullNameWasDeletedPermanently", { fullName })}
      footer={<Button onClick={onDone}>{candidatesWording.text("exitReasonDialog.done")}</Button>}
    >
      <div className="flex flex-col gap-3 text-body text-u-text2">
        <p>{candidatesWording.text("erasePersonDialog.sendThemTheConfirmationLetter")}</p>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={handleDownload}>
            <Icon d={ICONS.download} size={14} />
            {candidatesWording.text("erasePersonDialog.downloadLetter")}
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={handleCopy}>
            <Icon d={ICONS.copy} size={14} />
            {candidatesWording.text("erasePersonDialog.copyAsText")}
          </Button>
        </div>
        <p role="note" className="rounded-u-card border border-u-accent/35 bg-u-accent-tint px-3 py-2">
          {candidatesWording.rich("erasePersonDialog.bNothingKeepsThisLetter", {}, {
            b: (chunks) => <b className="font-semibold text-u-text">{chunks}</b>,
          })}
        </p>
      </div>
    </Modal>
  );
}

function WhatGoes({ preview }: { preview: PersonErasurePreview }) {
  const bold = { b: (chunks: ReactNode[]) => <b className="font-semibold text-u-text">{chunks}</b> };
  const lines: Array<{ key: string; icon: string; content: ReactNode }> = [
    { key: "positions", icon: ICONS.position, content: candidatesWording.rich("erasePersonDialog.positionsGone", { count: preview.positions }, bold) },
    { key: "notes", icon: ICONS.noteBubble, content: candidatesWording.rich("erasePersonDialog.notesGone", { count: preview.notes }, bold) },
    {
      key: "documents",
      icon: ICONS.fileText,
      content: candidatesWording.rich("erasePersonDialog.documentsGone", { count: preview.documents, files: preview.files }, bold),
    },
    {
      key: "emails",
      icon: ICONS.mail,
      content: candidatesWording.rich("erasePersonDialog.emailsGone", { count: preview.emails, runs: preview.outreachRuns }, bold),
    },
    { key: "meetings", icon: ICONS.calendar, content: candidatesWording.rich("erasePersonDialog.meetingsGone", { count: preview.meetings }, bold) },
    { key: "recordings", icon: ICONS.mic, content: candidatesWording.rich("erasePersonDialog.recordingsGone", { count: preview.recordings }, bold) },
    { key: "tasks", icon: ICONS.checklist, content: candidatesWording.rich("erasePersonDialog.tasksGone", { count: preview.tasks }, bold) },
  ];
  return (
    <ul aria-label={candidatesWording.text("erasePersonDialog.whatGoes")} className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      {lines.map((line) => (
        <li key={line.key} className="flex items-center gap-2 rounded-u-control bg-u-raised px-2.5 py-1.5 text-note">
          <Icon d={line.icon} size={13} className="flex-none text-u-text3" />
          <span>{line.content}</span>
        </li>
      ))}
    </ul>
  );
}
