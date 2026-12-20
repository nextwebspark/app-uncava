import { ApiRequestError } from "../../lib/apiClient";
import type { PendingInvitation } from "./api/types";
import { signInWording } from "./wording";

/**
 * Whether an invitation is to the workspace already open: a role on top of the membership held there — a client
 * contact asked onto the team, or staff named a contact — never an invitation "to" the place the person already is.
 */
export function isInvitationHere(invitation: PendingInvitation, currentWorkspaceId: string | null | undefined): boolean {
  return invitation.workspaceId === currentWorkspaceId;
}

/** How a pending invitation reads in a menu: "Invited to Northgate", or "Invited as Member here". */
export function invitationLabel(
  invitation: PendingInvitation,
  currentWorkspaceId: string | null | undefined,
  /** The workspace's mode, lower-case: the client's role word chooses by it. */
  mode: string,
): string {
  return isInvitationHere(invitation, currentWorkspaceId)
    ? signInWording.text("invitationLabel.invitedAsRoleHere", { role: invitation.role, mode })
    : signInWording.text("invitationLabel.invitedToWorkspaceName", { workspaceName: invitation.workspaceName });
}

/** Revoked, accepted elsewhere or lapsed since it was listed: the list is stale and should be read again. */
export function isDeadInvitation(error: unknown): boolean {
  return error instanceof ApiRequestError
    && (error.code === "INVITATION_INVALID" || error.code === "INVITATION_EXPIRED");
}
