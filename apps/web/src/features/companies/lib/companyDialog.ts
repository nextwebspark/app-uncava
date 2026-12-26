import type { Placement } from "../api/types";

/** The dialogs a company's row and its drawer both open, one at a time. */
export type CompanyDialogKind = "person" | "off-limits" | "group" | "placement" | "archive";

export interface CompanyDialogTarget {
  kind: CompanyDialogKind;
  companyId: string;
  /** The placement being corrected; absent for a new one. */
  placement?: Placement;
}
