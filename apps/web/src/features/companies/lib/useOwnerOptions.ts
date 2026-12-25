import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { ListboxOption } from "../../../components/ui/ListboxSelect";
import { useAuth } from "../../auth/AuthProvider";
import { isPureClient } from "../../auth/roles";
import * as workspaceApi from "../../workspace/api/workspaceApi";
import type { Colleague } from "../api/types";

/** Who may own a company: any colleague on staff, and whoever holds this one already though they have since left. */
export function useOwnerOptions(held: Colleague | null): ListboxOption<string>[] {
  const { user } = useAuth();
  const members = useQuery({ queryKey: workspaceApi.MEMBERS_KEY, queryFn: workspaceApi.members });
  return useMemo(() => {
    const staff = (members.data ?? []).filter((member) => !isPureClient(member.roles));
    const options = staff.map((member) => ({
      value: member.userId,
      label: member.userId === user?.id ? `${member.fullName} (you)` : member.fullName,
    }));
    if (held && !options.some((option) => option.value === held.userId)) {
      options.push({ value: held.userId, label: held.name });
    }
    return [...options, { value: "", label: "Nobody" }];
  }, [members.data, user?.id, held]);
}
