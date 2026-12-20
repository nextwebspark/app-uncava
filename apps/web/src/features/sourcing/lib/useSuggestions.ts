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
      const parts = [added.added > 0 ? sourcingWording.text("useSuggestions.addedPeopleToInUniverse", { people: added.added }) : sourcingWording.text("useSuggestions.nobodyWasAdded")];
      if (added.alreadyOnPosition > 0) parts.push(sourcingWording.text("useSuggestions.alreadyOnPositionAlreadyOnThisPosition", {
        alreadyOnPosition: added.alreadyOnPosition,
      }));
      if (added.expired > 0) parts.push(sourcingWording.text("useSuggestions.expiredExpiredSearchAgain", { expired: added.expired }));
      if (added.withheld > 0) parts.push(sourcingWording.text("useSuggestions.withheldOnTheSuppressionList", { withheld: added.withheld }));
      if (added.added > 0) toast.success(parts.join(" · "));
      else toast(parts.join(" · "));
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
