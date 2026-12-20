import { useMutation } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { PageHeader } from "../../../components/layout/PageHeader";
import { Button, useToast } from "../../../components/ui";
import { messageFor } from "../../../lib/errorCodes";
import { useSingleFlight } from "../../../lib/useSingleFlight";
import { formatList } from "../../../lib/language/format";
import { workspaceRoleLabel } from "../../workspace/lib/vocabulary";
import { useAuth } from "../../auth/AuthProvider";
import * as authApi from "../../auth/api/authApi";
import { invitationRoleWord, isDeadInvitation, isInvitationHere } from "../../auth/invitationLabel";
import type { PendingInvitation, WorkspaceSummary } from "../../auth/api/types";
import { isPureClient } from "../../auth/roles";
import { NewWorkspaceModal } from "../../workspace/components/NewWorkspaceModal";
import { WorkspaceMark } from "../../workspace/components/WorkspaceMark";
import { useWorkspaceVocabulary } from "../../workspace/lib/vocabulary";
import { settingsWording } from "../wording";

/**
 * Settings → Workspaces: every workspace the caller is in, the invitations waiting for them, and the
 * door to founding another. Everyone's — a member of two firms switches here as well as from the
 * topbar — but only <b>staff</b> of the current workspace may create one: a client representative is
 * an outside contact on a mandate, not a consultant founding a firm.
 */
export function SettingsWorkspacesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canCreate = !isPureClient(user?.workspace?.roles ?? []);
  // The URL is the dialog's one state, so the topbar's Create workspace opens it whether or not this page is showing.
  const createOpen = canCreate && searchParams.get("create") === "1";
  const setCreateOpen = (open: boolean) => setSearchParams(open ? { create: "1" } : {}, { replace: !open });

  if (!user) return null;
  const workspaces = user.workspaces;
  const closeCreate = () => setCreateOpen(false);

  return (
    <>
      <PageHeader
        title={settingsWording.text("settingsWorkspacesPage.workspaces")}
        subtitle={settingsWording.text("settingsWorkspacesPage.workspacesEachWithItsOwn", {
          workspacesCount: workspaces.length,
        })}
        action={
          canCreate ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Icon d={ICONS.plus} size={15} />
              {settingsWording.text("settingsWorkspacesPage.createWorkspace")}
            </Button>
          ) : undefined
        }
      />

      <div className="rounded-[10px] border border-u-border bg-u-raised px-5 py-2">
        {workspaces.map((workspace) => (
          <WorkspaceRow key={workspace.id} workspace={workspace} current={workspace.id === user.workspace?.id} />
        ))}
      </div>

      {user.pendingInvitations.length > 0 && (
        <section className="mt-5">
          <h3 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-u-text3">
            {settingsWording.text("settingsWorkspacesPage.invitations")}
          </h3>
          <div className="rounded-[10px] border border-u-border bg-u-raised px-5 py-2">
            {user.pendingInvitations.map((invitation) => (
              <InvitationRow key={invitation.id} invitation={invitation} />
            ))}
          </div>
        </section>
      )}

      {createOpen && <NewWorkspaceModal onClose={closeCreate} />}
    </>
  );
}

function WorkspaceRow({ workspace, current }: { workspace: WorkspaceSummary; current: boolean }) {
  const { switchWorkspace } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const open = useMutation({
    mutationFn: () => switchWorkspace(workspace.id),
    onSuccess: () => navigate("/"),
    onError: (error) => toast.error(messageFor(error)),
  });

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-u-border py-3 first:border-t-0">
      <WorkspaceMark workspace={workspace} size={30} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-body font-medium">{workspace.name}</div>
        <div className="mt-0.5 truncate font-mono text-meta text-u-text3">
          {formatList(workspace.roles.map(workspaceRoleLabel))}
        </div>
      </div>

      {current ? (
        <span className="rounded-full bg-u-direct-tint px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-u-direct">
          {settingsWording.text("settingsWorkspacesPage.current")}
        </span>
      ) : (
        <Button variant="secondary" size="xs" loading={open.isPending} onClick={() => open.mutate()}>
          {settingsWording.text("settingsWorkspacesPage.open")}
        </Button>
      )}
    </div>
  );
}

function InvitationRow({ invitation }: { invitation: PendingInvitation }) {
  const { user, acceptAndSwitch, reload } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const vocabulary = useWorkspaceVocabulary();
  const once = useSingleFlight();

  const accept = useMutation({
    mutationFn: () => acceptAndSwitch(() => authApi.acceptInvitationById(invitation.id)),
    onSuccess: () => navigate("/"),
    onError: (error) => {
      toast.error(messageFor(error));
      // Revoked or lapsed since /me was read: refresh so the row goes rather than failing every click.
      if (isDeadInvitation(error)) {
        void reload();
      }
    },
  });

  // isPending reaches the button a render late; a double click must not send the accept twice.
  const handleAccept = () => void once(() => accept.mutateAsync().catch(() => undefined));

  const here = isInvitationHere(invitation, user?.workspace?.id);
  const role = invitationRoleWord(invitation, vocabulary);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-u-border py-3 first:border-t-0">
      <div className="min-w-0 flex-1">
        <div className="truncate text-body font-medium">
          {invitation.workspaceName}
          {here && <span className="ms-2 text-meta font-normal text-u-text3">
            {settingsWording.text("settingsWorkspacesPage.thisWorkspace")}
          </span>}
        </div>
        <div className="mt-0.5 truncate font-mono text-meta text-u-text3">
          {invitation.inviterName
            ? settingsWording.text("settingsWorkspacesPage.inviterInvitedYouAs", { inviter: invitation.inviterName, role })
            : settingsWording.text("settingsWorkspacesPage.youWereInvitedAs", { role })}
        </div>
      </div>
      <Button size="xs" loading={accept.isPending} onClick={handleAccept}>
        {settingsWording.text("settingsWorkspacesPage.accept")}
      </Button>
    </div>
  );
}
