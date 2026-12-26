import type { QueryClient } from "@tanstack/react-query";
import { request } from "../../../lib/apiClient";
import { CLIENTS_KEY } from "../../clients/api/clientsApi";
import type {
  AddCompanyPayload,
  AddCompanyPersonPayload,
  AddPlacementPayload,
  CompanyActivity,
  CompanyDetail,
  CompanyPerson,
  CompanyRow,
  CompanyStatusPayload,
  DecisionRole,
  EditCompanyPayload,
  EditPlacementPayload,
  LinkGroupPayload,
  OffLimitsCompany,
  OffLimitsPayload,
} from "./types";

const BASE = "/business-development";

/** Under the client records' own key, since they are the same rows: whatever re-reads those re-reads these. */
export const COMPANY_DIRECTORY_KEY = [...CLIENTS_KEY, "directory"] as const;
export const COMPANIES_KEY = [...COMPANY_DIRECTORY_KEY, "companies"] as const;
export const COMPANY_PEOPLE_KEY = [...COMPANY_DIRECTORY_KEY, "people"] as const;
export const OFF_LIMITS_KEY = [...COMPANY_DIRECTORY_KEY, "off-limits"] as const;
export const COMPANY_DETAIL_KEY = (companyId: string) => [...COMPANY_DIRECTORY_KEY, "company", companyId] as const;
export const COMPANY_ACTIVITY_KEY = (companyId: string) => [...COMPANY_DIRECTORY_KEY, "activity", companyId] as const;

export function refreshCompanies(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: CLIENTS_KEY });
}

/** Draws what a change in place answered at once, rather than the old value until the list is read again. */
export function holdCompany(queryClient: QueryClient, saved: CompanyDetail): void {
  queryClient.setQueryData<CompanyDetail>(COMPANY_DETAIL_KEY(saved.company.id), saved);
  queryClient.setQueryData<CompanyRow[]>(COMPANIES_KEY, (held) =>
    held?.map((company) => (company.id === saved.company.id ? saved.company : company)),
  );
  refreshCompanies(queryClient);
}

/** Archived companies too, each carrying `archivedAt`; every view but Archived leaves them out. */
export function companies(signal?: AbortSignal): Promise<CompanyRow[]> {
  return request<CompanyRow[]>(`${BASE}/companies`, { signal });
}

export function companyPeople(signal?: AbortSignal): Promise<CompanyPerson[]> {
  return request<CompanyPerson[]>(`${BASE}/people`, { signal });
}

export function offLimitsCompanies(signal?: AbortSignal): Promise<OffLimitsCompany[]> {
  return request<OffLimitsCompany[]>(`${BASE}/off-limits`, { signal });
}

export function companyDetail(companyId: string, signal?: AbortSignal): Promise<CompanyDetail> {
  return request<CompanyDetail>(`${BASE}/companies/${companyId}`, { signal });
}

export function companyActivity(companyId: string, signal?: AbortSignal): Promise<CompanyActivity[]> {
  return request<CompanyActivity[]>(`${BASE}/companies/${companyId}/activity`, { signal });
}

export function addCompany(payload: AddCompanyPayload): Promise<CompanyDetail> {
  return request<CompanyDetail>(`${BASE}/companies`, { method: "POST", body: payload });
}

export function editCompany(companyId: string, payload: EditCompanyPayload): Promise<CompanyDetail> {
  return request<CompanyDetail>(`${BASE}/companies/${companyId}`, { method: "PUT", body: payload });
}

export function changeCompanyStatus(companyId: string, payload: CompanyStatusPayload): Promise<CompanyDetail> {
  return request<CompanyDetail>(`${BASE}/companies/${companyId}/status`, { method: "PUT", body: payload });
}

export function setCompanyOwner(companyId: string, ownerUserId: string | null): Promise<CompanyDetail> {
  return request<CompanyDetail>(`${BASE}/companies/${companyId}/owner`, { method: "PUT", body: { ownerUserId } });
}

export function setOffLimits(companyId: string, payload: OffLimitsPayload): Promise<CompanyDetail> {
  return request<CompanyDetail>(`${BASE}/companies/${companyId}/off-limits`, { method: "PUT", body: payload });
}

export function linkGroup(companyId: string, payload: LinkGroupPayload): Promise<CompanyDetail> {
  return request<CompanyDetail>(`${BASE}/companies/${companyId}/group`, { method: "PUT", body: payload });
}

export function addCompanyPerson(companyId: string, payload: AddCompanyPersonPayload): Promise<CompanyPerson> {
  return request<CompanyPerson>(`${BASE}/companies/${companyId}/people`, { method: "POST", body: payload });
}

export function setDecisionRole(companyId: string, personId: string, decisionRole: DecisionRole): Promise<CompanyPerson> {
  return request<CompanyPerson>(`${BASE}/companies/${companyId}/people/${personId}`, {
    method: "PATCH",
    body: { decisionRole },
  });
}

export function removeCompanyPerson(companyId: string, personId: string): Promise<void> {
  return request<void>(`${BASE}/companies/${companyId}/people/${personId}`, { method: "DELETE" });
}

export function addPlacement(companyId: string, payload: AddPlacementPayload): Promise<CompanyDetail> {
  return request<CompanyDetail>(`${BASE}/companies/${companyId}/placements`, { method: "POST", body: payload });
}

export function editPlacement(
  companyId: string,
  placementId: string,
  payload: EditPlacementPayload,
): Promise<CompanyDetail> {
  return request<CompanyDetail>(`${BASE}/companies/${companyId}/placements/${placementId}`, {
    method: "PUT",
    body: payload,
  });
}

export function removePlacement(companyId: string, placementId: string): Promise<void> {
  return request<void>(`${BASE}/companies/${companyId}/placements/${placementId}`, { method: "DELETE" });
}
