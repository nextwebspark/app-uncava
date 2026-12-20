import { ICONS } from "../../../components/layout/Icon";
import { ToolbarViewSwitch, type ToolbarView } from "../../../components/ui/Toolbar";
import { strategyWording } from "../wording";

export type StrategyMode = "companies" | "people";

const MODES: readonly ToolbarView<StrategyMode>[] = [
  {
    value: "companies",
    get label() { return strategyWording.text("strategyModeToggle.companies"); },
    icon: ICONS.globe,
  },
  {
    value: "people",
    get label() { return strategyWording.text("strategyModeToggle.people"); },
    icon: ICONS.candidates,
  },
];

/** Strategy's two questions: companies in the universe we hold, or people in ContactOut's index. */
export function StrategyModeToggle({ mode, onChange }: { mode: StrategyMode; onChange: (mode: StrategyMode) => void }) {
  return <ToolbarViewSwitch label={strategyWording.text("strategyModeToggle.searchFor")} views={MODES} value={mode} onChange={onChange} />;
}
