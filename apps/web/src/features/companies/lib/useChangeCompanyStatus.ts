import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../components/ui";
import { messageFor } from "../../../lib/errorCodes";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyRelationship, CompanyRow, CompanyStatusPayload } from "../api/types";
import { companyDirectoryWording } from "../wording";
import { RELATIONSHIPS } from "./companyLabels";

interface StatusChange extends CompanyStatusPayload {
  /** What an Undo goes back to; absent on the undo itself. */
  previous?: CompanyStatusPayload;
}

/** One status change for the list and the company's panel, with an Undo as a candidate's has. */
export function useChangeCompanyStatus(company: CompanyRow) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const change = useMutation({
    mutationFn: ({ relationship, clientSince }: StatusChange) =>
      directoryApi.changeCompanyStatus(company.id, { relationship, clientSince }),
    onSuccess: (saved, { previous }) => {
      directoryApi.holdCompany(queryClient, saved);
      const message = companyDirectoryWording.text("status.changedToast", {
        name: saved.company.name,
        status: RELATIONSHIPS[saved.company.relationship].phrase,
      });
      toast.success(message, previous && { undo: () => change.mutate(previous) });
    },
    onError: (error) => toast.error(messageFor(error)),
  });

  return {
    changeTo: (relationship: CompanyRelationship) =>
      change.mutate({
        relationship,
        previous: { relationship: company.relationship, clientSince: company.clientSince },
      }),
    isPending: change.isPending,
  };
}
