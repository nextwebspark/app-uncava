import { defineWording } from "../../../lib/wording/wording";

/** Platform → Wording's own sentences: rewordable like any other screen's. */
export const platformWording = defineWording(
  "platform.wording",
  { page: "Platform", area: "Wording" },
  {
    subtitle: {
      kind: "description",
      text: "The sentences people read on screens, in emails and in reports. An edit is saved for approval; nothing changes for anyone until another super admin approves it, and an earlier release can be put back at any time.",
    },
    draftsBanner: { kind: "help", text: "Only super admins see drafts. Everyone else reads release {version}." },
    cannotPublish: { kind: "banner", text: "You can save drafts, not approve them." },
    legend: {
      kind: "help",
      text: "Shipped: the text that came with the release. Edited: published here. Waiting for approval: you wrote it, and another super admin has to approve it. To approve: someone else wrote it, and you can.",
    },
    searchHelp: {
      kind: "help",
      text: "Copy a sentence from any screen, email or report and paste it into the search, names and numbers included. Enter opens the first match.",
    },
    noMatch: { kind: "empty-state", text: "No wording matches. Clear the search or pick another filter." },
    notRewordable: {
      kind: "empty-state",
      text: "No text here says that. Buttons, tabs, menus, field labels and column headings are part of the app and can't be reworded here.",
    },
    hiddenByFilters: { kind: "empty-state", text: "Nothing matches with these filters. Clearing them shows {texts}." },
    closestOnly: {
      kind: "help",
      text: "No text says exactly that, so these are the closest. Buttons, tabs, menus, field labels and column headings can't be reworded here.",
    },
    sameTextElsewhere: {
      kind: "help",
      text: "The same words are also shown in these places. Each is edited on its own.",
    },
    unsavedEdit: { kind: "dialog", text: "What you typed here hasn't been saved as a draft." },
    plainTextHint: {
      kind: "help",
      text: "Plain text only: no links or formatting. Words in braces are filled in for each reader; keep each one exactly as written.",
    },
    shippedChanged: {
      kind: "banner",
      text: "A release changed the shipped text after this edit was published. The edit still serves; read the new shipped text, then save the edit again or reset it.",
    },
    setAside: {
      kind: "banner",
      text: "The shipped text now fills in different words, so this edit can't serve and the shipped text does. Write it again from the shipped text.",
    },
    outdatedDraft: {
      kind: "banner",
      text: "This draft was written against an older shipped text. Check it against the text above and save it again before publishing.",
    },
    emailFrame: {
      kind: "help",
      text: "Only these words are yours to change; the email around them stays as it is.",
    },
    waitingForApproval: {
      kind: "banner",
      text: "Another super admin has to approve this before anyone reads it. You can still change it.",
    },
    toApprove: {
      kind: "banner",
      text: "{writer} wrote this and it needs approval. If you change it, it becomes yours and someone else has to approve it.",
    },
    noOtherApprover: {
      kind: "banner",
      text: "You are the only super admin, so nobody can approve what you save. It waits until there is a second one.",
    },
    ownDrafts: { kind: "help", text: "You wrote these, so another super admin has to approve them." },
    nothingToApprove: { kind: "description", text: "There is nothing from anyone else for you to approve." },
    publishBody: {
      kind: "dialog",
      text: "Each screen draws the new wording the next time it renders after fetching it: a page loaded from now on fetches it straight away, a tab already open within five minutes or when it is next shown. Emails and reports use it from the next one sent. Release {version} can be put back at any time.",
    },
    moveBody: {
      kind: "dialog",
      text: "Every text goes back to how release {version} left it, on each screen the next time it renders after fetching it: straight away for a page loaded from now on, within five minutes or when next shown for a tab already open. Drafts are kept, and release {live} can be put live again.",
    },
    draftSaved: { kind: "toast", text: "Saved for approval. Nobody reads it until another super admin approves it." },
    draftDiscarded: { kind: "toast", text: "Draft discarded." },
    published: { kind: "toast", text: "Release {version} published. Screens pick it up as they load, or within five minutes." },
    moved: { kind: "toast", text: "Release {version} is live. Screens pick it up as they load, or within five minutes." },
    noReleaseChanges: { kind: "empty-state", text: "The shipped wording: nothing changed yet." },
    readFailed: { kind: "error", text: "Wording couldn't be read just now" },
    readFailedBody: {
      kind: "error",
      text: "Every screen, email and report is showing its shipped text meanwhile. Nothing you have saved is lost.",
    },
    outdatedInRelease: {
      kind: "banner",
      text: "Written against an older shipped text. Open it, check it and save it again before publishing.",
    },
  },
);
