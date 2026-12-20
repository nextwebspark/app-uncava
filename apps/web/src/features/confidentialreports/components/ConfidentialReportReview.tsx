import { useQuery } from "@tanstack/react-query";
import { useRef, type ReactNode } from "react";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { Button, Modal, useToast } from "../../../components/ui";
import { ApiRequestError } from "../../../lib/apiClient";
import { codeOf, messageFor, messageForCode } from "../../../lib/errorCodes";
import { formatInstantDate } from "../../../lib/format";
import { saveBlob } from "../../../lib/saveBlob";
import { useAuth } from "../../auth/AuthProvider";
import type { CandidateCompensation } from "../../candidates/api/types";
import type { CandidateScorecard } from "../../candidates/api/scorecardTypes";
import { useWorkspaceVocabulary } from "../../workspace/lib/vocabulary";
import { getReportSettings, REPORT_SETTINGS_KEY } from "../api/reportSettingsApi";
import type { ConfidentialReport, DraftEntry, DraftFieldKey, DraftNotice } from "../api/types";
import {
  chipOf,
  currentPackageOf,
  entryText,
  expectedPackageOf,
  isAwaitingValue,
  isDraftGone,
  LONG_FIELDS,
  LONGEST_VALUE,
  longestOf,
  payloadOf,
  previewFileNameOf,
  sourceOf,
  stateOf,
  templateNameOf,
  valueOf,
  type EntryList,
} from "../lib/reportDraft";
import { entryPartsOf, roleTagsOf } from "../lib/writtenParts";
import type { ConfidentialReportActions } from "../lib/useConfidentialReport";
import { useReportEdits } from "../lib/useReportEdits";
import { DisputedValueChoices } from "./DisputedValueChoices";
import { ReportAttachmentList } from "./ReportAttachmentList";
import { ReportCompetencies } from "./ReportCompetencies";
import { ReportValueInput } from "./ReportValueInput";
import { EmptyLine, NoticeLine, ReadOnlyRow, ReviewSection, ValueRow } from "./ReviewRows";
import { SourceChip } from "./SourceChip";
import { ValueEvidence } from "./ValueEvidence";
import { confidentialReportsWording } from "../wording";

type SectionId =
  | "cover"
  | "details"
  | "package"
  | "career"
  | "education"
  | "evaluation"
  | "written"
  | "competencies"
  | "consultant"
  | "attach";

interface ReportSectionSpec {
  id: SectionId;
  title: string;
  hint?: string;
  fields: readonly DraftFieldKey[];
}

const SECTIONS: readonly ReportSectionSpec[] = [
  {
    id: "cover",
    get title() { return confidentialReportsWording.text("confidentialReportReview.cover"); },
    fields: ["positionTitle", "client"],
  },
  {
    id: "details",
    get title() { return confidentialReportsWording.text("confidentialReportReview.candidateDetails"); },
    fields: [
      "candidateName",
      "currentRole",
      "location",
      "nationality",
      "contact",
      "languages",
      "noticePeriod",
      "availableFrom",
      "mobility",
    ],
  },
  {
    id: "package",
    get title() { return confidentialReportsWording.text("confidentialReportReview.package"); },
    fields: [],
  },
  {
    id: "career",
    get title() { return confidentialReportsWording.text("confidentialReportReview.careerSummary"); },
    get hint() { return confidentialReportsWording.text("confidentialReportReview.repeatsForEachEmployerWith"); },
    fields: [],
  },
  {
    id: "education",
    get title() { return confidentialReportsWording.text("confidentialReportReview.educationAndTraining"); },
    fields: [],
  },
  {
    id: "evaluation",
    get title() { return confidentialReportsWording.text("confidentialReportReview.evaluation"); },
    fields: ["summary", "brings", "workingStyle", "motivation"],
  },
  {
    id: "written",
    get title() { return confidentialReportsWording.text("confidentialReportReview.writtenForThisTemplate"); },
    fields: [],
  },
  {
    id: "competencies",
    get title() { return confidentialReportsWording.text("common.competencyAssessment"); },
    fields: [],
  },
  {
    id: "consultant",
    get title() { return confidentialReportsWording.text("confidentialReportReview.consultant"); },
    fields: [],
  },
  {
    id: "attach",
    get title() { return confidentialReportsWording.text("confidentialReportReview.attachAtTheEnd"); },
    fields: [],
  },
];

/** The refusals Create answers for one attachment, each naming it. */
const ATTACHMENT_REFUSALS: ReadonlySet<string> = new Set([
  "CONFIDENTIAL_REPORT_ATTACHMENT_PROTECTED",
  "CONFIDENTIAL_REPORT_ATTACHMENT_TOO_LONG",
  "CONFIDENTIAL_REPORT_ATTACHMENT_UNREADABLE",
]);

const FIELD_LABELS: Record<Exclude<DraftFieldKey, "client">, string> = {
  get positionTitle() { return confidentialReportsWording.text("confidentialReportReview.position"); },
  get candidateName() { return confidentialReportsWording.text("confidentialReportReview.name"); },
  get currentRole() { return confidentialReportsWording.text("confidentialReportReview.currentRole"); },
  get location() { return confidentialReportsWording.text("confidentialReportReview.location"); },
  get nationality() { return confidentialReportsWording.text("confidentialReportReview.nationality"); },
  get contact() { return confidentialReportsWording.text("confidentialReportReview.contact"); },
  get languages() { return confidentialReportsWording.text("confidentialReportReview.languages"); },
  get noticePeriod() { return confidentialReportsWording.text("confidentialReportReview.noticePeriod"); },
  get availableFrom() { return confidentialReportsWording.text("confidentialReportReview.availableFrom"); },
  get mobility() { return confidentialReportsWording.text("confidentialReportReview.mobility"); },
  get summary() { return confidentialReportsWording.text("confidentialReportReview.summary"); },
  get brings() { return confidentialReportsWording.text("confidentialReportReview.whatTheyBring"); },
  get workingStyle() { return confidentialReportsWording.text("confidentialReportReview.workingStyle"); },
  get motivation() { return confidentialReportsWording.text("confidentialReportReview.motivation"); },
};

/** The Assessment tab's section each evaluation part is read from, as that tab names it. */
const ASSESSMENT_SECTION: Partial<Record<DraftFieldKey, string>> = {
  get summary() { return confidentialReportsWording.text("confidentialReportReview.careerSummary"); },
  get brings() { return confidentialReportsWording.text("confidentialReportReview.coreValue"); },
  get workingStyle() { return confidentialReportsWording.text("confidentialReportReview.personalityWorkingStyle"); },
  get motivation() { return confidentialReportsWording.text("confidentialReportReview.motivationForTheRole"); },
};

const NOTES: Partial<Record<DraftFieldKey, string>> = {
  get nationality() { return confidentialReportsWording.text("confidentialReportReview.onlyEverFromTheRecord"); },
  get contact() { return confidentialReportsWording.text("confidentialReportReview.aPersonalEmailNeverTheir"); },
  get brings() { return confidentialReportsWording.text("confidentialReportReview.onePointPerLine"); },
};

const NOTICE_LOOK: Record<DraftNotice, { tone: "info" | "warn"; text: string }> = {
  assessmentDraft: {
    tone: "info",
    get text() { return confidentialReportsWording.text("confidentialReportReview.theAssessmentIsStillA"); },
  },
  cvMayBeOutOfDate: {
    tone: "warn",
    get text() { return confidentialReportsWording.text("confidentialReportReview.thisCvMayBeOut"); },
  },
  noCv: {
    tone: "warn",
    get text() { return confidentialReportsWording.text("confidentialReportReview.noCvWasChosenCareer"); },
  },
  aiOff: {
    tone: "info",
    get text() { return confidentialReportsWording.text("confidentialReportReview.aiDraftedAssessmentsAreOff"); },
  },
};

const leftOutPlaceholder = () => confidentialReportsWording.text("confidentialReportReview.leftOutPlaceholder");
const disputedPlaceholder = () => confidentialReportsWording.text("confidentialReportReview.disputedPlaceholder");
const notRecordedLeftOut = () => confidentialReportsWording.text("confidentialReportReview.notRecordedLeftOut");

/**
 * Review confidential report (`PositionConfidentialReport.dc.html`): every value the report will say, with where it
 * came from, in the report's own order. Closing keeps the draft, edits included, unless that Keep has just failed.
 */
export function ConfidentialReportReview({
  open,
  report,
  candidateName,
  positionTitle,
  compensation,
  scorecard,
  actions,
  onClose,
  onCreated,
}: {
  open: boolean;
  report: ConfidentialReport;
  candidateName: string;
  positionTitle: string;
  compensation: CandidateCompensation | null;
  scorecard: CandidateScorecard | undefined;
  actions: ConfidentialReportActions;
  onClose: () => void;
  onCreated: () => void;
}) {
  const vocabulary = useWorkspaceVocabulary();
  const { user } = useAuth();
  const edits = useReportEdits();
  const toast = useToast();
  const settings = useQuery({
    queryKey: REPORT_SETTINGS_KEY,
    queryFn: ({ signal }) => getReportSettings(signal),
    enabled: open,
  });
  const scroller = useRef<HTMLDivElement>(null);
  const draft = report.draft;
  if (!draft) return null;

  const templateName = templateNameOf(report);
  const templateGone = report.template === "uploaded" && report.templateId === null;
  const sections = SECTIONS.filter((section) => section.id !== "written" || draft.written.length > 0);
  const writtenValueOf = (tag: string, value: string | null) => edits.written.top[tag] ?? value ?? "";
  const emptyWritten = draft.written.filter((part) => writtenValueOf(part.tag, part.value).trim() === "").length;
  const fieldOf = (key: DraftFieldKey) => draft.fields.find((field) => field.key === key);
  const awaiting = draft.fields.filter((field) => isAwaitingValue(field, edits.fields[field.key])).length;
  const empty =
    draft.fields.filter((field) => stateOf(field, edits.fields[field.key]) === "empty").length + emptyWritten;
  const nameField = fieldOf("candidateName");
  const unnamed = !nameField || valueOf(nameField, edits.fields.candidateName).trim() === "";
  const pending = actions.keep.isPending || actions.create.isPending;
  const error = actions.keep.error ?? actions.create.error ?? actions.preview.error;
  const isStale = codeOf(error) === "CONFIDENTIAL_REPORT_STALE";
  const isGone = templateGone || codeOf(error) === "CONFIDENTIAL_REPORT_TEMPLATE_GONE";
  const canCreate = awaiting === 0 && !unnamed && !isStale && !isGone;
  const attachments = edits.attachments ?? draft.attachments;
  const refusedDocumentId =
    error instanceof ApiRequestError && ATTACHMENT_REFUSALS.has(error.code) ? (error.problem.documentId ?? null) : null;
  const stillRefused = refusedDocumentId !== null && attachments.includes(refusedDocumentId);

  const forgetEdits = () => {
    edits.reset();
    actions.keep.reset();
    actions.create.reset();
    actions.preview.reset();
  };

  const sayIfGone = (failure: unknown) => {
    if (isDraftGone(codeOf(failure) ?? undefined)) toast.error(messageForCode("CONFIDENTIAL_REPORT_NOT_READY"));
  };

  const close = () => {
    forgetEdits();
    onClose();
  };

  const handleKeep = () => {
    if (!edits.dirty) {
      close();
      return;
    }
    actions.keep.mutate(payloadOf(report, edits.fields, edits.entries, edits.attachments, edits.written), {
      onSuccess: close,
      onError: sayIfGone,
    });
  };

  const handleDismiss = () => {
    if (pending) return;
    if (actions.keep.isError || isStale) close();
    else handleKeep();
  };

  const handlePreview = () =>
    actions.preview.mutate(payloadOf(report, edits.fields, edits.entries, edits.attachments, edits.written), {
      onSuccess: (pdf) => saveBlob(pdf, previewFileNameOf(nameField ? valueOf(nameField, edits.fields.candidateName) : candidateName)),
    });

  const handleReload = () => {
    forgetEdits();
    void actions.report.refetch();
  };

  const handleCreate = () => {
    if (!canCreate) return;
    actions.create.mutate(payloadOf(report, edits.fields, edits.entries, edits.attachments, edits.written), {
      onSuccess: () => {
        forgetEdits();
        onCreated();
      },
      onError: (failure) => {
        if (codeOf(failure) === "CONFIDENTIAL_REPORT_TEMPLATE_CHANGED") edits.reset();
        sayIfGone(failure);
      },
    });
  };

  const waitsOf = (section: ReportSectionSpec) =>
    (section.id === "attach" && stillRefused ? 1 : 0) +
    (section.id === "written" ? emptyWritten : 0) +
    section.fields.filter((key) => {
      const field = fieldOf(key);
      return field !== undefined && stateOf(field, edits.fields[key]) !== "set";
    }).length;

  const labelOf = (key: DraftFieldKey) => (key === "client" ? vocabulary.unit : FIELD_LABELS[key]);

  const renderField = (key: DraftFieldKey) => {
    const field = fieldOf(key);
    if (!field) return null;
    const edit = edits.fields[key];
    const state = stateOf(field, edit);
    const { source, from } = sourceOf(field, edit);
    const disputed = !field.settled;
    const note =
      state === "empty" && ASSESSMENT_SECTION[key] && field.source === "none" && !edit
        ? confidentialReportsWording.text("confidentialReportReview.isStillEmptyOnThe", {
          assessmentSection: ASSESSMENT_SECTION[key],
        })
        : NOTES[key];
    return (
      <ValueRow
        key={key}
        id={`cr-f-${key}`}
        label={labelOf(key)}
        chip={<SourceChip look={chipOf(source, from, state)} />}
      >
        {state === "unsettled" ? (
          <DisputedValueChoices
            id={`cr-f-${key}`}
            field={field}
            label={labelOf(key)}
            onPick={(index) => edits.setField(key, { picked: index })}
          />
        ) : (
          <ReportValueInput
            id={`cr-f-${key}`}
            long={LONG_FIELDS.has(key)}
            maxLength={longestOf(key)}
            value={valueOf(field, edit)}
            missing={state === "empty"}
            placeholder={state === "empty" ? (disputed ? disputedPlaceholder() : leftOutPlaceholder()) : undefined}
            autoFocus={disputed}
            onChange={(value) => edits.setField(key, { value })}
          />
        )}
        {field.alternatives.length > 0 && state !== "unsettled" && (
          <p className="mt-1.5 font-mono text-meta text-u-text3">
            {field.alternatives
              .map((choice) => `${chipOf(choice.source, choice.from, "set").label}: ${choice.value}`)
              .join(" · ")}
          </p>
        )}
        {disputed && (
          <button
            type="button"
            onClick={() => (edit ? edits.clearField(key) : edits.setField(key, { value: "" }))}
            className="mt-1.5 font-mono text-meta font-medium text-u-text3 hover:text-u-text"
          >
            {edit ? confidentialReportsWording.text("confidentialReportReview.pickFromTheSourcesInstead") : confidentialReportsWording.text("confidentialReportReview.writeItYourself")}
          </button>
        )}
        {note && <p className="mt-1.5 text-meta text-u-text3">{note}</p>}
        {state !== "unsettled" && !edit && field.evidence.length > 0 && (
          <ValueEvidence
            id={key}
            items={field.evidence}
            open={edits.openEvidence.has(key)}
            onToggle={() => edits.toggleEvidence(key)}
          />
        )}
      </ValueRow>
    );
  };

  const renderEntries = (list: EntryList, items: DraftEntry[], long: boolean) => {
    const roleTags = roleTagsOf(items);
    return items.map((entry, index) => {
      const id = `cr-${list}-${index}`;
      const text = entryText(items, edits.entries[list], index);
      const parts = entryPartsOf(entry, text, roleTags);
      const edited = edits.entries[list]?.[index] !== undefined;
      const missing = text.trim() === "";
      return (
        <ValueRow
          key={id}
          id={id}
          label={entry.title || confidentialReportsWording.text("confidentialReportReview.untitled")}
          chip={<SourceChip look={chipOf(edited ? "you" : entry.source, null, missing ? "empty" : "set")} />}
        >
          <ReportValueInput
            id={id}
            long={long}
            maxLength={LONGEST_VALUE}
            value={text}
            missing={missing}
            placeholder={missing ? leftOutPlaceholder() : undefined}
            onChange={(value) => edits.setEntry(list, index, value)}
          />
          {missing && <p className="mt-1.5 text-meta text-u-text3">
            {confidentialReportsWording.text("confidentialReportReview.leftEmptyThisIsLeft")}
          </p>}
          {!edited && entry.evidence.length > 0 && (
            <ValueEvidence
              id={id}
              items={entry.evidence}
              open={edits.openEvidence.has(id)}
              onToggle={() => edits.toggleEvidence(id)}
            />
          )}
          {parts.length > 0 && (
            <div className="mt-2.5 grid gap-3 border-s-2 border-u-border ps-3">
              {parts.map((part, at) => {
                const partId = `${id}-w-${at}`;
                const typed = edits.written.entries[list]?.[index]?.[part.key];
                const value = typed ?? part.value ?? "";
                return (
                  <div key={part.key}>
                    <div className="mb-1 flex items-center gap-2">
                      <label htmlFor={partId} className="min-w-0 flex-1 text-meta font-semibold text-u-text2">
                        {part.roleTitle ? `${part.label} · ${part.roleTitle}` : part.label}
                      </label>
                      <SourceChip
                        look={chipOf(typed !== undefined ? "you" : part.source, null, value.trim() ? "set" : "empty")}
                      />
                    </div>
                    <ReportValueInput
                      id={partId}
                      long
                      maxLength={LONGEST_VALUE}
                      value={value}
                      missing={value.trim() === ""}
                      placeholder={value.trim() === "" ? leftOutPlaceholder() : undefined}
                      onChange={(next) => edits.setEntryWritten(list, index, part.key, next)}
                    />
                    {typed === undefined && part.evidence.length > 0 && (
                      <ValueEvidence
                        id={partId}
                        items={part.evidence}
                        open={edits.openEvidence.has(partId)}
                        onToggle={() => edits.toggleEvidence(partId)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </ValueRow>
      );
    });
  };

  const renderSectionBody = (section: ReportSectionSpec): ReactNode => {
    switch (section.id) {
      case "cover":
        return (
          <>
            {section.fields.map(renderField)}
            <ReadOnlyRow label={confidentialReportsWording.text("confidentialReportReview.date")} chip={<SourceChip look={{ label: confidentialReportsWording.text("confidentialReportReview.today"), tone: "neutral", ai: false }} />}>
              {formatInstantDate(new Date().toISOString())}
            </ReadOnlyRow>
            <ReadOnlyRow label={confidentialReportsWording.text("confidentialReportReview.preparedBy")} chip={<SourceChip look={chipOf("you", null, "set")} />}>
              {user?.fullName}
            </ReadOnlyRow>
          </>
        );
      case "details":
      case "evaluation":
        return section.fields.map(renderField);
      case "package":
        return (
          <>
            <ReadOnlyRow
              label={confidentialReportsWording.text("confidentialReportReview.currentPackage")}
              chip={<SourceChip look={chipOf("record", null, currentPackageOf(compensation) ? "set" : "empty")} />}
              note={confidentialReportsWording.text("confidentialReportReview.filledFromTheRecordNever")}
            >
              {currentPackageOf(compensation) ?? notRecordedLeftOut()}
            </ReadOnlyRow>
            <ReadOnlyRow
              label={confidentialReportsWording.text("confidentialReportReview.expectedPackage")}
              chip={<SourceChip look={chipOf("record", null, expectedPackageOf(compensation) ? "set" : "empty")} />}
            >
              {expectedPackageOf(compensation) ?? notRecordedLeftOut()}
            </ReadOnlyRow>
          </>
        );
      case "career":
        return draft.career.length > 0 ? (
          <>
            <p className="mt-2 text-meta text-u-text3">
              {confidentialReportsWording.text("confidentialReportReview.oneRoleALineAs")}
            </p>
            {renderEntries("career", draft.career, true)}
          </>
        ) : (
          <EmptyLine>{confidentialReportsWording.text("confidentialReportReview.nothingOnTheCvOr")}</EmptyLine>
        );
      case "education":
        return draft.education.length + draft.training.length > 0 ? (
          <>
            {renderEntries("education", draft.education, false)}
            {renderEntries("training", draft.training, false)}
          </>
        ) : (
          <EmptyLine>{confidentialReportsWording.text("confidentialReportReview.nothingOnTheCvOr")}</EmptyLine>
        );
      case "written":
        return draft.written.map((part, at) => {
          const id = `cr-w-${at}`;
          const typed = edits.written.top[part.tag];
          const value = writtenValueOf(part.tag, part.value);
          return (
            <ValueRow
              key={part.tag}
              id={id}
              label={part.label}
              chip={
                <SourceChip
                  look={chipOf(typed !== undefined ? "you" : part.source, null, value.trim() ? "set" : "empty")}
                />
              }
            >
              <ReportValueInput
                id={id}
                long
                maxLength={LONGEST_VALUE}
                value={value}
                missing={value.trim() === ""}
                placeholder={value.trim() === "" ? leftOutPlaceholder() : undefined}
                onChange={(next) => edits.setWritten(part.tag, next)}
              />
              {typed === undefined && part.evidence.length > 0 && (
                <ValueEvidence
                  id={id}
                  items={part.evidence}
                  open={edits.openEvidence.has(id)}
                  onToggle={() => edits.toggleEvidence(id)}
                />
              )}
            </ValueRow>
          );
        });
      case "competencies":
        return <ReportCompetencies scorecard={scorecard} />;
      case "consultant":
        return (
          <ReadOnlyRow
            label={confidentialReportsWording.text("confidentialReportReview.consultant")}
            chip={<SourceChip look={chipOf("you", null, "set")} />}
            note={confidentialReportsWording.text("confidentialReportReview.fromYourOwnProfileWhoever")}
          >
            {[user?.fullName, user?.title, user?.email, user?.phone].filter(Boolean).join(" · ")}
          </ReadOnlyRow>
        );
      case "attach":
        return (
          <ReportAttachmentList
            scope={actions.scope}
            ticked={attachments}
            refusedDocumentId={stillRefused ? refusedDocumentId : null}
            onChange={edits.setAttachments}
          />
        );
    }
  };

  const scrollTo = (id: SectionId) =>
    scroller.current?.querySelector(`#cr-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const footLine = awaiting
    ? confidentialReportsWording.text("confidentialReportReview.settleWhereTheSourcesDisagree", {
      count: confidentialReportsWording.text("confidentialReportReview.awaiting", { awaiting }),
    })
    : unnamed
      ? confidentialReportsWording.text("confidentialReportReview.giveTheCandidateAName")
      : !empty
        ? confidentialReportsWording.text("confidentialReportReview.changesHereGoIntoThis")
        : empty === 1
          ? confidentialReportsWording.text("confidentialReportReview.onePartIsEmpty")
          : confidentialReportsWording.text("confidentialReportReview.partsAreEmpty", {
            count: confidentialReportsWording.text("confidentialReportReview.empty", { empty }),
          });

  return (
    <Modal
      open={open}
      onClose={handleDismiss}
      dismissible={!pending}
      title={confidentialReportsWording.text("confidentialReportReview.reviewConfidentialReport")}
      subtitle={confidentialReportsWording.text("confidentialReportReview.subtitle", {
        candidate: candidateName,
        position: positionTitle,
        named: templateName ? "yes" : "no",
        template: templateName ?? "",
      })}
      headerAside={
        settings.data?.pdfPreview ? (
          <Button
            size="sm"
            variant="secondary"
            title={confidentialReportsWording.text("confidentialReportReview.theReportAsItStands")}
            loading={actions.preview.isPending}
            disabled={pending || isStale || isGone || unnamed}
            onClick={handlePreview}
          >
            <Icon d={ICONS.eye} size={13} />
            {confidentialReportsWording.text("confidentialReportReview.previewPdf")}
          </Button>
        ) : undefined
      }
      closeButton
      fills
      className="h-[90dvh] md:w-[1040px]"
      footer={
        <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2.5">
          {error ? (
            <span role="alert" className="min-w-56 flex-1 text-meta text-u-offlimits">
              {messageFor(error)}
            </span>
          ) : (
            <span className="min-w-56 flex-1 text-meta text-u-text3">{footLine}</span>
          )}
          {isStale && (
            <Button variant="secondary" onClick={handleReload}>
              {confidentialReportsWording.text("confidentialReportReview.reload")}
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={handleKeep}
            disabled={pending || isStale}
            loading={actions.keep.isPending}
          >
            {confidentialReportsWording.text("confidentialReportReview.keepAsDraft")}
          </Button>
          <Button onClick={handleCreate} disabled={!canCreate || pending} loading={actions.create.isPending}>
            {actions.create.isPending ? confidentialReportsWording.text("confidentialReportReview.creating") : confidentialReportsWording.text("confidentialReportReview.createReport")}
          </Button>
        </div>
      }
    >
      <div className="-mx-5 flex min-h-0 flex-1 md:-mx-[22px]">
        <nav
          aria-label={confidentialReportsWording.text("confidentialReportReview.reportSections")}
          className="hidden w-[210px] flex-none overflow-y-auto border-e border-u-border px-2.5 py-3.5 md:block"
        >
          {sections.map((section) => {
            const waits = waitsOf(section);
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => scrollTo(section.id)}
                className="flex w-full items-center gap-2 rounded-u-control px-2.5 py-[7px] text-start text-note font-medium text-u-text2 hover:bg-u-raised hover:text-u-text"
              >
                <span className="min-w-0 flex-1 truncate">{section.title}</span>
                {waits > 0 && (
                  <span
                    aria-label={confidentialReportsWording.text("confidentialReportReview.waitsWaitingOnYou", { waits })}
                    className="flex-none rounded-full bg-u-signal-tint px-1.5 font-mono text-eyebrow font-bold text-u-signal"
                  >
                    {waits}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div ref={scroller} className="min-w-0 flex-1 overflow-y-auto px-5 pb-6 md:px-6">
          {draft.notices.map((notice) => (
            <NoticeLine key={notice} tone={NOTICE_LOOK[notice].tone}>
              {NOTICE_LOOK[notice].text}
            </NoticeLine>
          ))}

          {templateGone && (
            <NoticeLine tone="warn">{messageForCode("CONFIDENTIAL_REPORT_TEMPLATE_GONE")}</NoticeLine>
          )}
          {sections.map((section, index) => (
            <ReviewSection
              key={section.id}
              id={section.id}
              title={section.title}
              hint={
                section.id !== "written"
                  ? section.hint
                  : templateName != null
                    ? confidentialReportsWording.text("confidentialReportReview.whatAsksTheAiTo", { templateName })
                    : confidentialReportsWording.text("confidentialReportReview.whatTheTemplateAsksTheAi")
              }
              last={index === sections.length - 1}
            >
              {renderSectionBody(section)}
            </ReviewSection>
          ))}
        </div>
      </div>
    </Modal>
  );
}
