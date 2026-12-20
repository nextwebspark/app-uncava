import type { AiControls } from "../../workspace/api/types";
import { settingsWording } from "../wording";

export const AI_SWITCHES: readonly { key: keyof AiControls; label: string; description: string }[] = [
  {
    key: "draftAssessments",
    get label() { return settingsWording.text("aiOnPeople.draftAssessmentsWithAi"); },
    get description() { return settingsWording.text("aiOnPeople.draftsScoresAndAReport"); },
  },
  {
    key: "enrichAutomatically",
    get label() { return settingsWording.text("aiOnPeople.aiEnrichOnCapture"); },
    get description() { return settingsWording.text("aiOnPeople.suggestsMissingDetailsWhenA"); },
  },
];
