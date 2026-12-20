import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Icon, ICONS } from "../../../../components/layout/Icon";
import { Button, FormError, Modal, Select, useToast } from "../../../../components/ui";
import { formatInstantDate, formatShortDate } from "../../../../lib/datetime";
import { messageFor } from "../../../../lib/errorCodes";
import { AI_DISCLOSURE } from "../../../privacy/lib/aiDisclosure";
import { UNCAVA_NOTICE_LABEL } from "../../../privacy/lib/privacyPageCopy";
import type { CandidatePrivacySettings } from "../../api/candidatePrivacyApi";
import * as poolApi from "../../api/poolApi";
import type { BulkConsentRequestResult, CandidateSource, PersonRecord } from "../../api/types";
import { sourcePhraseOf } from "../../lib/candidatePrivacy";
import { ASK_DAYS, consentStateOf } from "../../lib/consentChoice";
import { consentAskPreview, consentSkipLabel } from "../../lib/consentPreview";
import { useDataProtection } from "../../lib/useDataProtection";
import { candidatesWording } from "../../wording";

const DAY_MS = 86_400_000;
const NO_ROLE = "";

/** One person as Ask by email reads them. */
export interface AskConsentPerson {
  personId: string;
  fullName: string;
  email: string | null;
  source: CandidateSource | null;
  /** Why they cannot be asked, before the server says so; null when they can. */
  blocked: AskBlock | null;
  /** The open positions the email may name: ones the viewer works on. */
  positions: readonly { projectId: string; title: string }[];
}

export type AskConsentTarget =
  | { kind: "person"; person: AskConsentPerson; projectId?: string | null }
  | { kind: "selection"; people: readonly { personId: string; fullName: string }[] };

/** The drawer's person as Ask by email reads them. */
export function askConsentPersonOf(record: PersonRecord, now: number = Date.now()): AskConsentPerson {
  return {
    personId: record.personId,
    fullName: record.fullName,
    email: record.contacts.emails[0]?.address ?? null,
    source: record.source,
    blocked: askBlockOf(record, now),
    positions: record.positions
      .filter((position) => position.workable && !position.positionArchived)
      .map((position) => ({ projectId: position.projectId, title: position.positionTitle ?? candidatesWording.text("common.untitledPosition") })),
  };
}

type AskBlock = { reason: "noEmail" | "declined" | "restricted" | "agreed" | "asked"; date: string };

function askBlockOf(record: PersonRecord, now: number): AskBlock | null {
  if (record.contacts.emails.length === 0) return { reason: "noEmail", date: "" };
  if (record.doNotContact) return { reason: "declined", date: "" };
  if (record.processingRestriction) return { reason: "restricted", date: "" };
  const state = consentStateOf(record.privacy, null, now);
  if (state.kind === "declined") return { reason: "declined", date: "" };
  const ends = state.kind === "all" ? state.answer?.endsAt : null;
  if (ends && Date.parse(ends) - now > ASK_DAYS * DAY_MS) return { reason: "agreed", date: "" };
  if (state.asked) return { reason: "asked", date: formatShortDate(state.asked.at) ?? "" };
  return null;
}

/**
 * Ask by email (V280, `CandidatesConsentDialogs.dc.html`): one email from Uncava in the firm's name, its replies to the
 * firm's privacy contact. Naming a role offers three equal answers, broadest first; with none, always so for a
 * selection, two. Opening a link records nothing: each answer is confirmed on the page.
 */
export function AskConsentByEmailDialog({
  target,
  firm,
  onClose,
  onSent,
}: {
  target: AskConsentTarget;
  firm: CandidatePrivacySettings;
  onClose: () => void;
  onSent: (record: PersonRecord | null) => void;
}) {
  const toast = useToast();
  const { candidateNoticeUrl } = useDataProtection();
  const [now] = useState(() => Date.now());
  const one = target.kind === "person" ? target.person : null;
  const people = target.kind === "selection" ? target.people : [];
  const [projectId, setProjectId] = useState<string>(() => {
    if (!one) return NO_ROLE;
    const asked = target.kind === "person" ? target.projectId : null;
    if (asked !== undefined && asked !== null) {
      return one.positions.some((position) => position.projectId === asked) ? asked : NO_ROLE;
    }
    return one.positions[0]?.projectId ?? NO_ROLE;
  });
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BulkConsentRequestResult | null>(null);

  const sending = useMutation({
    mutationFn: async () =>
      one
        ? { record: await poolApi.requestConsent(one.personId, projectId || null), bulk: null }
        : { record: null, bulk: await poolApi.requestConsents(people.map((person) => person.personId)) },
    onSuccess: ({ record, bulk }) => {
      onSent(record);
      if (record) {
        toast.success(candidatesWording.text("askConsentByEmailDialog.consentRequestSentToast"));
        onClose();
        return;
      }
      if (bulk && bulk.skipped.length === 0) {
        toast.success(bulk.sent === 1
          ? candidatesWording.text("askConsentByEmailDialog.oneConsentRequestSentToast")
          : candidatesWording.text("askConsentByEmailDialog.consentRequestsSentToast", { sent: bulk.sent }));
        onClose();
        return;
      }
      setResult(bulk);
    },
    onError: (failure) => setError(messageFor(failure)),
  });

  const title = one ? candidatesWording.text("askConsentByEmailDialog.askFullNameByEmail", { fullName: one.fullName }) : candidatesWording.text("askConsentByEmailDialog.askPeopleCountPeopleByEmail", { peopleCount: people.length });

  if (result) {
    const names = new Map(people.map((person) => [person.personId, person.fullName]));
    return (
      <Modal
        open
        onClose={onClose}
        title={title}
        footer={
          <Button size="md" onClick={onClose}>
            {candidatesWording.text("exitReasonDialog.done")}
          </Button>
        }
      >
        <div className="flex flex-col gap-2 pb-4 text-body text-u-text2">
          <p className="type-micro-label text-u-text3">
            {candidatesWording.text("askConsentByEmailDialog.sentAskedSkippedCountSkipped", {
              sent: result.sent,
              skippedCount: result.skipped.length,
            })}
          </p>
          <ul aria-label={candidatesWording.text("askConsentByEmailDialog.skipped")} className="flex flex-col gap-2">
            {result.skipped.map((skip) => (
              <li key={skip.personId} className="flex items-baseline gap-2 text-note">
                <span className="min-w-0 flex-1 truncate text-u-text2">{names.get(skip.personId) ?? candidatesWording.text("personPositions.someoneOnItsOwn")}</span>
                <span className="flex-none font-mono text-meta text-u-text3">{consentSkipLabel(skip.reason)}</span>
              </li>
            ))}
          </ul>
        </div>
      </Modal>
    );
  }

  const first = one ? (one.fullName.split(" ")[0] ?? one.fullName) : "{first name}";
  const roleTitle = one?.positions.find((position) => position.projectId === projectId)?.title ?? null;
  const preview = consentAskPreview({
    firm: firm.controllerName ?? "",
    firstName: first,
    sourcePhrase: sourcePhraseOf(one ? one.source : null),
    roleTitle,
    months: firm.keepOnFileMonths,
    linkUntil: formatInstantDate(new Date(now + ASK_DAYS * DAY_MS).toISOString()) ?? "",
    noticeUrl: firm.noticeUrl ?? "",
    replyTo: firm.privacyContactEmail ?? "",
  });
  const blocked = one?.blocked ?? null;

  return (
    <Modal
      open
      onClose={onClose}
      dismissible={!sending.isPending}
      title={title}
      className="md:w-[560px]"
      footer={
        <>
          <Button variant="secondary" disabled={sending.isPending} onClick={onClose}>
            {candidatesWording.text("removeCandidateDialog.cancel")}
          </Button>
          <Button loading={sending.isPending} disabled={!!blocked} onClick={() => sending.mutate()}>
            {one ? candidatesWording.text("askConsentByEmailDialog.sendRequest") : candidatesWording.text("askConsentByEmailDialog.askPeopleCountPeopleCount", { peopleCount: people.length })}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5 pb-4 text-body text-u-text2">
        <FormError message={error} />
        <p>
          {one
            ? one.email
              ? candidatesWording.text("askConsentByEmailDialog.getsOneEmailAtFrom", { first, email: one.email })
              : candidatesWording.text("askConsentByEmailDialog.getsOneEmailAtTheirAddress", { first })
            : candidatesWording.text("askConsentByEmailDialog.eachGetsOneEmailFrom")}
        </p>
        {one && (
          <label className="flex flex-wrap items-center gap-2.5">
            <span className="type-micro-label text-u-text3">
              {candidatesWording.text("askConsentByEmailDialog.about")}
            </span>
            <Select
              aria-label={candidatesWording.text("askConsentByEmailDialog.theRoleTheEmailAsks")}
              density="compact"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              className="w-auto max-w-full"
            >
              {one.positions.map((position) => (
                <option key={position.projectId} value={position.projectId}>
                  {position.title}
                </option>
              ))}
              <option value={NO_ROLE}>
                {candidatesWording.text("askConsentByEmailDialog.noRoleNamedFutureRoles")}
              </option>
            </Select>
          </label>
        )}
        <div aria-label={candidatesWording.text("askConsentByEmailDialog.consentRequestPreview")} className="rounded-u-card border border-u-border bg-u-raised px-3.5 py-3">
          <div className="font-mono text-meta text-u-text3">
            {candidatesWording.text("common.fromControllerNameViaUncavaReply", {
              controllerName: firm.controllerName ?? "",
              privacyContactEmail: firm.privacyContactEmail ?? "",
            })}
          </div>
          <div className="mt-1 text-note font-semibold text-u-text">{preview.subject}</div>
          {preview.opening.map((line) => (
            <p key={line} className="mt-2 text-note text-u-text2">
              {line}
            </p>
          ))}
          <p className="mt-2 text-note text-u-text2">
            {EMAIL_WORDS.whatAYesMeans}
          </p>
          <ul className="mt-1 list-disc ps-5 text-note text-u-text2">
            {preview.covers.map((cover) => (
              <li key={cover}>{cover}</li>
            ))}
          </ul>
          <p className="mt-2 text-note text-u-text2">{preview.choice}</p>
          <p className="mt-2 text-note text-u-text3">{AI_DISCLOSURE}</p>
          <div className="mt-2.5 grid gap-1.5">
            {preview.answers.map((answer) => (
              <span
                key={answer}
                className="block rounded-md border border-u-accent px-2.5 py-1.5 text-center text-note font-semibold text-u-accent"
              >
                {answer}
              </span>
            ))}
          </div>
          <p className="mt-2 text-note text-u-text3">{preview.close}</p>
          <div className="mt-2 flex flex-wrap gap-2 font-mono text-meta">
            <span className="text-u-accent">{EMAIL_WORDS.ourPrivacyNotice}</span>
            {candidateNoticeUrl && (
              <>
                <span aria-hidden className="text-u-text3">
                  ·
                </span>
                <span className="text-u-accent">{UNCAVA_NOTICE_LABEL}</span>
              </>
            )}
          </div>
        </div>
        {blocked && one && (
          <p
            role="alert"
            className="rounded-u-card border border-u-offlimits/35 bg-u-offlimits-tint px-3 py-2.5 text-note"
          >
            {candidatesWording.text("askConsentByEmailDialog.fullNameCantBeAskedBlocked", {
              fullName: one.fullName,
              reason: blocked.reason,
              date: blocked.date,
            })}
          </p>
        )}
        <div className="flex gap-2.5 rounded-u-card border border-u-border bg-u-raised px-3 py-2.5 font-mono text-meta text-u-text2">
          <Icon d={ICONS.info} size={15} className="mt-px flex-none text-u-text3" />
          <span>
            {candidatesWording.text("askConsentByEmailDialog.openingTheEmailRecordsNothing", {
              askDays: ASK_DAYS,
            })}
          </span>
        </div>
      </div>
    </Modal>
  );
}

/** @untranslated The consent email's own words, previewed as sent: they follow the candidate's language (L4). */
const EMAIL_WORDS = {
  whatAYesMeans: "What a yes means:",
  ourPrivacyNotice: "Our privacy notice",
};
