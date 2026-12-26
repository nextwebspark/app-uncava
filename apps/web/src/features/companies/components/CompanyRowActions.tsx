import { ICONS } from "../../../components/layout/Icon";
import { ActionMenu, MenuItem, MenuSeparator } from "../../../components/ui/ActionMenu";
import { useMayArchiveClients } from "../../clients/components/ClientArchive";
import type { CompanyRow } from "../api/types";
import type { CompanyDialogKind } from "../lib/companyDialog";
import { companyDirectoryWording } from "../wording";

const actionsOffered = (): readonly { kind: CompanyDialogKind; label: string; icon: string }[] => [
  { kind: "person", label: "Add a person", icon: ICONS.userPlus },
  { kind: "off-limits", label: "Set off-limits", icon: ICONS.shield },
  { kind: "group", label: companyDirectoryWording.text("group.linkToAGroup"), icon: ICONS.building },
  { kind: "placement", label: "Add a placement", icon: ICONS.check },
];

/** A company's ⋯, on its row and in its panel. */
export function CompanyRowActions({
  company,
  onEdit,
  onDialog,
}: {
  company: CompanyRow;
  /** Opens its details for editing in the panel. */
  onEdit: () => void;
  onDialog: (kind: CompanyDialogKind) => void;
}) {
  const mayArchive = useMayArchiveClients();
  // An archived company is read only until it is restored, which its drawer offers.
  if (company.archivedAt) return null;
  return (
    <ActionMenu label={`${company.name} options`}>
      {(close) => {
        const choose = (act: () => void) => () => {
          close();
          act();
        };
        return (
          <>
            <MenuItem icon={ICONS.pencil} onSelect={choose(onEdit)}>
              Edit company
            </MenuItem>
            {actionsOffered().map(({ kind, label, icon }) => (
              <MenuItem key={kind} icon={icon} onSelect={choose(() => onDialog(kind))}>
                {label}
              </MenuItem>
            ))}
            {mayArchive && (
              <>
                <MenuSeparator />
                <MenuItem icon={ICONS.archive} onSelect={choose(() => onDialog("archive"))}>
                  Archive company
                </MenuItem>
              </>
            )}
          </>
        );
      }}
    </ActionMenu>
  );
}
