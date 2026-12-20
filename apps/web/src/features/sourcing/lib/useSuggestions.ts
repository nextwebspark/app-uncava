import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../components/ui/Toast";
import { messageFor } from "../../../lib/errorCodes";
import { useProjectRowsChanged } from "../../../lib/projectRows";
import * as sourcingApi from "../api/sourcingApi";
import { sourcingWording } from "../wording";

/** What each company's latest search found, and Add, which files the ticked people from what was read. */
export function useSuggestions(projectId: string, open: boolean) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const rowsChanged = useProjectRowsChanged();
  const key = sourcingApi.sourcingKeys.suggestions(projectId);

  const suggestions = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => sourcingApi.getSuggestions(projectId, signal),
    enabled: open,
  });

  const add = useMutation({
    mutationFn: (people: { triageCompanyId: string; linkedinSlug: string }[]) =>
      sourcingApi.addSuggested(projectId, people),
    onSuccess: (added) => {
      void queryClient.invalidateQueries({ queryKey: key });
      void rowsChanged(projectId);
      const line = sourcingWording.text("useSuggestions.addedToast", {
        added: added.added,
        already: added.alreadyOnPosition,
        expired: added.expired,
        withheld: added.withheld,
      });
      if (added.added > 0) toast.success(line);
      else toast(line);
    },
    onError: (error) => toast.error(messageFor(error)),
  });

  return {
    companies: suggestions.data?.companies ?? [],
    loading: suggestions.isPending && open,
    refetch: suggestions.refetch,
    add: add.mutate,
    adding: add.isPending,
  };
}
