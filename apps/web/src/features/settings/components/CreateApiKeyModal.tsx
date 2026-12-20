import { useState } from "react";
import { Button, ChoiceCardGroup, Field, FormError, Input, Modal, Select } from "../../../components/ui";
import { CheckBox } from "../../../components/ui/FilterCheckRow";
import { messageFor } from "../../../lib/errorCodes";
import type { ApiKeyKind, ApiKeyScope, CreateApiKeyRequest } from "../api/types";
import {
  API_KEY_SCOPES,
  DEFAULT_SCOPES,
  EXPIRY_CHOICES,
  expiryDateAfter,
  KIND_LABEL,
  isWrite,
  MCP_SCOPE,
  readOf,
  readsSomething,
} from "../lib/apiKeys";
import { settingsWording } from "../wording";

const KIND_OPTIONS = [
  {
    value: "PERSONAL",
    title: KIND_LABEL.PERSONAL,
    get body() { return settingsWording.text("createApiKeyModal.yoursReadsOnlyThePositions"); },
  },
  {
    value: "SERVICE",
    title: KIND_LABEL.SERVICE,
    get body() { return settingsWording.text("createApiKeyModal.theWorkspacesReadsEveryPosition"); },
  },
] as const;

/** Name, kind (offered to an admin alone), scopes and expiry. */
export function CreateApiKeyModal({
  canMakeWorkspaceKeys,
  workspaceName,
  creating,
  error,
  onCreate,
  onClose,
}: {
  canMakeWorkspaceKeys: boolean;
  workspaceName: string;
  creating: boolean;
  error: unknown;
  onCreate: (request: CreateApiKeyRequest) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ApiKeyKind>("PERSONAL");
  const [scopes, setScopes] = useState<ApiKeyScope[]>([...DEFAULT_SCOPES]);
  const [expiresInDays, setExpiresInDays] = useState(90);
  const blocked = !name.trim() || !readsSomething(scopes);
  const opensMcp = scopes.includes(MCP_SCOPE);
  const changesData = scopes.some(isWrite);
  const workspaceKey = canMakeWorkspaceKeys && kind === "SERVICE";

  // A write brings its read, and the server grants that read whatever the form says, so the form never shows less
  // than the key gets: ticking a write ticks its read, and unticking the read unticks the write.
  const handleToggleScope = (scope: ApiKeyScope) =>
    setScopes((current) => {
      if (current.includes(scope)) return current.filter((held) => held !== scope && readOf(held) !== scope);
      const implied = readOf(scope);
      return implied && !current.includes(implied) ? [...current, scope, implied] : [...current, scope];
    });

  const handleSubmit = () => {
    if (blocked) return;
    onCreate({
      name: name.trim(),
      kind: canMakeWorkspaceKeys ? kind : "PERSONAL",
      scopes: API_KEY_SCOPES.map((choice) => choice.scope).filter((scope) => scopes.includes(scope)),
      expiresInDays,
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={settingsWording.text("createApiKeyModal.createApiKey")}
      className="md:w-[520px]"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {settingsWording.text("createApiKeyModal.cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={blocked} loading={creating}>
            {settingsWording.text("common.createKey")}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        <Field label={settingsWording.text("createApiKeyModal.name")} hint={settingsWording.text("createApiKeyModal.whatWillUseItSo")}>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={settingsWording.text("createApiKeyModal.eGPowerBiDashboard")}
            maxLength={80}
            autoFocus
          />
        </Field>

        {canMakeWorkspaceKeys && (
          <div className="mb-4">
            <span className="type-micro-label mb-1.5 block font-mono text-u-text3">
              {settingsWording.text("createApiKeyModal.kind")}
            </span>
            <ChoiceCardGroup label={settingsWording.text("createApiKeyModal.kindOfKey")} options={KIND_OPTIONS} value={kind} onChange={setKind} />
          </div>
        )}

        <div className="mb-4">
          <span className="type-micro-label mb-1.5 block font-mono text-u-text3">
            {settingsWording.text("createApiKeyModal.whatItCanDo")}
          </span>
          <div className="divide-y divide-u-border rounded-lg border border-u-border bg-u-raised">
            {API_KEY_SCOPES.map((choice) => (
              <ScopeCheckRow
                key={choice.scope}
                {...choice}
                checked={scopes.includes(choice.scope)}
                onToggle={() => handleToggleScope(choice.scope)}
              />
            ))}
          </div>
        </div>

        <Field
          label={settingsWording.text("createApiKeyModal.expires")}
          hint={settingsWording.text("createApiKeyModal.stopsWorkingOnCreateA", {
            expiryDate: expiryDateAfter(expiresInDays),
          })}
        >
          <Select value={expiresInDays} onChange={(event) => setExpiresInDays(Number(event.target.value))}>
            {EXPIRY_CHOICES.map((choice) => (
              <option key={choice.days} value={choice.days}>
                {choice.label}
              </option>
            ))}
          </Select>
        </Field>

        <p className="rounded-lg border border-u-border bg-u-raised px-3 py-2.5 font-mono text-[11.5px]/[1.55] text-u-text3">
          {reachLineOf({ workspaceKey, workspaceName, changesData, opensMcp })}
        </p>
        {error != null && (
          <div className="mt-3">
            <FormError message={messageFor(error)} />
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function ScopeCheckRow({
  scope,
  note,
  personalData,
  writes,
  checked,
  onToggle,
}: {
  scope: ApiKeyScope;
  note: string;
  personalData: boolean;
  writes: boolean;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex w-full items-start gap-2.5 px-3 py-2.5 text-start hover:bg-u-surface focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-u-accent"
    >
      <span className="mt-px">
        <CheckBox checked={checked} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <code className="font-mono text-[12px] font-medium text-u-text">{scope}</code>
          {personalData && (
            <span className="rounded-full bg-u-offlimits-tint px-[7px] py-px font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-u-offlimits">
              {settingsWording.text("createApiKeyModal.personalData")}
            </span>
          )}
          {writes && (
            <span className="type-tag rounded-full bg-u-accent-tint px-[7px] py-px font-mono text-u-accent">
              {settingsWording.text("createApiKeyModal.changesData")}
            </span>
          )}
          {scope === MCP_SCOPE && (
            <span className="rounded-full bg-u-accent-tint px-[7px] py-px font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-u-accent">
              {settingsWording.text("createApiKeyModal.aiAccess")}
            </span>
          )}
        </span>
        <span className="mt-0.5 block font-mono text-[11px]/[1.5] text-u-text3">{note}</span>
      </span>
    </button>
  );
}

/** Settings.dc.html's reach line: what the key reaches, whom it changes data as, and what an AI agent holding it can do. */
export function reachLineOf({
  workspaceKey,
  workspaceName,
  changesData,
  opensMcp,
}: {
  workspaceKey: boolean;
  workspaceName: string;
  changesData: boolean;
  opensMcp: boolean;
}): string {
  const readOnly = changesData ? "" : "Read-only. ";
  if (workspaceKey) {
    return (
      settingsWording.text("createApiKeyModal.readOnlyThisKeyReachesEvery", { readOnly, workspaceName }) +
      (changesData
        ? " Its changes are made as its own account, named after the key, and only where an admin allows changes" +
          " through keys; opening a position or changing a task needs it to name the member it acts for."
        : "") +
      (opensMcp ? " An AI agent holding it can do the same." : "")
    );
  }
  return (
    settingsWording.text("createApiKeyModal.readOnlyThisKeyNeverReaches", { readOnly }) +
    (changesData ? " It changes data as you, and only where an admin allows changes through keys." : "") +
    (opensMcp ? " An AI agent holding it can do the same, so keep it out of shared prompts and repositories." : "")
  );
}
