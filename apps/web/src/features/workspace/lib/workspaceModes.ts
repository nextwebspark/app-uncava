import type { ChoiceCardOption } from "../../../components/ui";
import { WORKSPACE_MODES, type WorkspaceMode } from "../../auth/api/types";
import { workspaceWording } from "../wording";

const COPY: Record<WorkspaceMode, { title: string; body: string }> = {
  AGENCY: {
    get title() { return workspaceWording.text("workspaceModes.searchFirm"); },
    get body() { return workspaceWording.text("workspaceModes.youRunSearchesForClient"); },
  },
  COMPANY: {
    get title() { return workspaceWording.text("workspaceModes.inHouseTalentTeam"); },
    get body() { return workspaceWording.text("workspaceModes.youHireForYourOwn"); },
  },
};

/** The two answers to "who do you hire for", as the organisation step and Settings → General draw them. */
export const WORKSPACE_MODE_OPTIONS: readonly ChoiceCardOption<WorkspaceMode>[] = WORKSPACE_MODES.map((mode) => ({
  value: mode,
  get title() { return COPY[mode].title; },
  get body() { return COPY[mode].body; },
}));
