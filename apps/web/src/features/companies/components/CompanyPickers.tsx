import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../components/ui";
import { ListboxSelect } from "../../../components/ui/ListboxSelect";
import { messageFor } from "../../../lib/errorCodes";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyRow } from "../api/types";
import { RELATIONSHIP_ORDER, RELATIONSHIPS } from "../lib/companyLabels";
import { useChangeCompanyStatus } from "../lib/useChangeCompanyStatus";
import { useOwnerOptions } from "../lib/useOwnerOptions";
import { companyDirectoryWording } from "../wording";

const STATUSES = RELATIONSHIP_ORDER.map((value) => ({
  value,
  label: RELATIONSHIPS[value].label,
  swatch: RELATIONSHIPS[value].swatch,
}));

/** The status as a dropdown, wherever a company is listed or open: a pick is the save. */
export function CompanyStatusPicker({
  company,
  className,
  "aria-label": ariaLabel = "Status",
}: {
  company: CompanyRow;
  className?: string;
  "aria-label"?: string;
}) {
  const status = useChangeCompanyStatus(company);
  return (
    <ListboxSelect
      variant="inline"
      aria-label={ariaLabel}
      value={company.relationship}
      options={STATUSES}
      disabled={status.isPending}
      onChange={status.changeTo}
      footnote={companyDirectoryWording.text("status.changesByItself")}
      className={className}
    />
  );
}

export function CompanyOwnerPicker({ company }: { company: CompanyRow }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const owners = useOwnerOptions(company.owner);
  const owning = useMutation({
    mutationFn: (ownerUserId: string | null) => directoryApi.setCompanyOwner(company.id, ownerUserId),
    onSuccess: (saved) => directoryApi.holdCompany(queryClient, saved),
    onError: (error) => toast.error(messageFor(error)),
  });
  return (
    <ListboxSelect
      variant="inline"
      aria-label="Owner"
      searchable
      searchPlaceholder="Search your team"
      noMatch="Nobody matches"
      value={company.owner?.userId ?? ""}
      options={owners}
      disabled={owning.isPending}
      onChange={(ownerUserId) => owning.mutate(ownerUserId || null)}
    />
  );
}
