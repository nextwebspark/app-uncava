import { helpWording } from "../wording";

export interface WhatsNewHighlight {
  title: string;
  body: string;
}

export interface WhatsNewRelease {
  version: string;
  date: string;
  highlights: readonly WhatsNewHighlight[];
}

/** Newest first, two to four highlights each. A version is what a reader's "seen" mark remembers, so it never changes once shipped. */
export const WHATS_NEW: readonly WhatsNewRelease[] = [
  {
    version: "v0.20.0",
    date: "2026-10-14",
    highlights: [
      {
        get title() { return helpWording.text("whatsNew.tasksMentionsAndNotifications"); },
        get body() { return helpWording.text("whatsNew.aNextActionIsNow"); },
      },
      {
        get title() { return helpWording.text("whatsNew.aSmootherPipelineBoard"); },
        get body() { return helpWording.text("whatsNew.aCardLandsExactlyWhere"); },
      },
      {
        get title() { return helpWording.text("whatsNew.betterBriefsFromAPosition"); },
        get body() { return helpWording.text("whatsNew.readingADescriptionGivesCompetency"); },
      },
      {
        get title() { return helpWording.text("whatsNew.clearerFormErrors"); },
        get body() { return helpWording.text("whatsNew.whenSomethingCantBeSaved"); },
      },
    ],
  },
  {
    version: "v0.19.0",
    date: "2026-10-13",
    highlights: [
      {
        get title() { return helpWording.text("whatsNew.tidierPipelineStages"); },
        get body() { return helpWording.text("whatsNew.settingsPipelineStagesFoldsEach"); },
      },
      {
        get title() { return helpWording.text("whatsNew.aFasterStrategyAssistant"); },
        get body() { return helpWording.text("whatsNew.theAssistantAnswersNoticeablyQuicker"); },
      },
    ],
  },
  {
    version: "v0.18.0",
    date: "2026-10-13",
    highlights: [
      {
        get title() { return helpWording.text("whatsNew.yourOwnPipelineOnA"); },
        get body() { return helpWording.text("whatsNew.setTheStagesAndStatuses"); },
      },
      {
        get title() { return helpWording.text("whatsNew.rankCompaniesAgainstTheBrief"); },
        get body() { return helpWording.text("whatsNew.askTheStrategyAssistantTo"); },
      },
      {
        get title() { return helpWording.text("whatsNew.helpRightWhereYouAre"); },
        get body() { return helpWording.text("whatsNew.pressAnywhereForArticlesAbout"); },
      },
    ],
  },
];

const SEEN_KEY = "lm-whats-new-seen";

export function latestUnseen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) !== WHATS_NEW[0].version;
  } catch {
    return false;
  }
}

export function markWhatsNewSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, WHATS_NEW[0].version);
  } catch {
    // A refused write only means the dot shows again next time.
  }
}
