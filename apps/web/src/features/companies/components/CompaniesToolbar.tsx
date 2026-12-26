import type { ReactNode } from "react";
import { Icon, ICONS } from "../../../components/layout/Icon";
import {
  TOOLBAR_PRIMARY,
  TOOLBAR_ROW,
  ToolbarLabel,
  ToolbarSearch,
  ToolbarViewSwitch,
  type ToolbarView,
} from "../../../components/ui/Toolbar";

export type Listed = "companies" | "people";

const LISTED: readonly ToolbarView<Listed>[] = [
  { value: "companies", label: "Companies", icon: ICONS.building },
  { value: "people", label: "People", icon: ICONS.candidates },
];

/** The page's one row above its list, as Strategy and In universe have; the topbar already names the page. */
export function CompaniesToolbar({
  listed,
  onListedChange,
  query,
  onQuery,
  onQueryBlur,
  columns,
  onAdd,
}: {
  listed: Listed;
  onListedChange: (listed: Listed) => void;
  query: string;
  onQuery: (query: string) => void;
  onQueryBlur: () => void;
  columns?: ReactNode;
  /** Absent when the companies could not be read: a new one could not be checked against them. */
  onAdd?: () => void;
}) {
  const searched = listed === "people" ? "people" : "companies";
  return (
    <div className={TOOLBAR_ROW}>
      <ToolbarViewSwitch label="Show" views={LISTED} value={listed} onChange={onListedChange} />
      <div className="contents" onBlur={onQueryBlur}>
        <ToolbarSearch value={query} onChange={onQuery} label={`Search ${searched}`} placeholder={`Search ${searched}…`} />
      </div>
      <div className="flex flex-none items-center gap-3 sm:ml-auto">
        {/* A phone draws cards, which have no columns to choose. */}
        {columns && <span className="hidden md:contents">{columns}</span>}
        {onAdd && (
          <button type="button" onClick={onAdd} title="Add company" className={TOOLBAR_PRIMARY}>
            <Icon d={ICONS.plus} size={15} className="flex-none" />
            <ToolbarLabel>Add company</ToolbarLabel>
          </button>
        )}
      </div>
    </div>
  );
}
