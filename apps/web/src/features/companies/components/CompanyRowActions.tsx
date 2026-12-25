import { ICONS } from "../../../components/layout/Icon";
import { ActionMenu, MenuItem } from "../../../components/ui/ActionMenu";
import type { CompanyRow } from "../api/types";
import type { CompanyDialogKind } from "../lib/companyDialog";
import { companyDirectoryWording } from "../wording";

const actionsOffered = (): readonly { kind: CompanyDialogKind; label: string; icon: string }[] => [
  { kind: "edit", label: "Edit company", icon: ICONS.pencil },
  { kind: "person", label: "Add a person", icon: ICONS.userPlus },
  { kind: "off-limits", label: "Set off-limits", icon: ICONS.shield },
  { kind: "group", label: companyDirectoryWording.text("group.linkToAGroup"), icon: ICONS.building },
  { kind: "placement", label: "Add a placement", icon: ICONS.check },
];

export function CompanyRowActions({
  company,
  onDialog,
}: {
  company: CompanyRow;
  onDialog: (kind: CompanyDialogKind) => void;
}) {
  // An archived company is read only until it is restored, which its drawer offers.
  if (company.archivedAt) return null;
  return (
    <ActionMenu label={`${company.name} options`}>
      {(close) =>
        actionsOffered().map(({ kind, label, icon }) => (
          <MenuItem
            key={kind}
            icon={icon}
            onSelect={() => {
              close();
              onDialog(kind);
            }}
          >
            {label}
          </MenuItem>
        ))
      }
    </ActionMenu>
  );
}
