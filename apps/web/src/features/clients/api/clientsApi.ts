import { request } from "../../../lib/apiClient";
import type { HiringPersona } from "../../workspace/api/types";
import type {
  Client,
  ClientDetail,
  ClientRepresentative,
  CreateClientPayload,
  InviteRepresentativePayload,
  UpdateClientPayload,
} from "./types";

/** Every call the clients feature makes, plus the query keys its screens share. */

export const CLIENTS_KEY = ["clients"] as const;
export const clientKey = (clientId: string) => ["clients", clientId] as const;

/** Archived records too; every list and picker filters with `isArchivedClient`. */
export function clients(): Promise<Client[]> {
  return request<Client[]>("/clients?includeArchived=true");
}

/** A workspace admin's alone, once none of its positions is live; the typed name is checked again by the server. */
export function archiveClient(clientId: string, confirmName: string): Promise<ClientDetail> {
  return request<ClientDetail>(`/clients/${clientId}/archive`, { method: "POST", body: { confirmName } });
}

export function restoreClient(clientId: string): Promise<ClientDetail> {
  return request<ClientDetail>(`/clients/${clientId}/restore`, { method: "POST" });
}

export function client(clientId: string): Promise<ClientDetail> {
  return request<ClientDetail>(`/clients/${clientId}`);
}

export function createClient(payload: CreateClientPayload): Promise<Client> {
  return request<Client>("/clients", { method: "POST", body: payload });
}

export function updateClient(clientId: string, payload: UpdateClientPayload): Promise<ClientDetail> {
  return request<ClientDetail>(`/clients/${clientId}`, { method: "PATCH", body: payload });
}

export function updateClientPersona(clientId: string, persona: HiringPersona): Promise<ClientDetail> {
  return request<ClientDetail>(`/clients/${clientId}/persona`, { method: "PUT", body: persona });
}

export function resendRepresentativeInvitation(clientId: string, representativeId: string): Promise<void> {
  return request<void>(`/clients/${clientId}/representatives/${representativeId}/resend`, { method: "POST" });
}

export function cancelRepresentativeInvitation(clientId: string, representativeId: string): Promise<void> {
  return request<void>(`/clients/${clientId}/representatives/${representativeId}/invitation`, { method: "DELETE" });
}

export function inviteRepresentative(
  clientId: string,
  payload: InviteRepresentativePayload,
): Promise<ClientRepresentative> {
  return request<ClientRepresentative>(`/clients/${clientId}/representatives`, {
    method: "POST",
    body: payload,
  });
}
