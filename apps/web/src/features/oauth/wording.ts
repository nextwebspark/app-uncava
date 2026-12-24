import { defineWording } from "../../lib/wording/wording";

export const connectAppWording = defineWording(
  "connectApp",
  { page: "Connect an app" },
  {
    "consentOutcomes.wasToldNoAndCan": {
      kind: "description",
      area: "Consent outcomes",
      text: "{clientName} was told no and can neither read nor change anything. You can close this window.",
    },
    "consentOutcomes.uncavaCouldntConnectAndIt": {
      kind: "description",
      area: "Consent outcomes",
      text: "Uncava couldn't connect {clientName}, and it can neither read nor change anything. Start the connection again from the app.",
    },
    "consentOutcomes.youreSignedInAsA": {
      kind: "description",
      area: "Consent outcomes",
      text: "You're signed in as a client contact of {workspaceName}, so {clientName} can't connect on your behalf. The positions shared with you stay open in Uncava as usual.",
    },
    "consentOutcomes.anAiAppCanConnect": {
      kind: "description",
      area: "Consent outcomes",
      text: "An AI app can connect only once your email address is verified. Follow the link we sent you, then start the connection again from the app.",
    },
    "consentOutcomes.nothingWasSharedAndYou": {
      kind: "description",
      area: "Consent outcomes",
      text: "Nothing was shared, and you were not sent anywhere. Start the connection again from the app.",
    },
    "workspacePicker.oneWorkspacePerConnectionConnect": {
      kind: "description",
      area: "Workspace picker",
      text: "One workspace per connection. Connect again to add another.",
    },
    "consentRows.positions": {
      kind: "help",
      area: "What it can read and change",
      text: "Title, brief, hiring company, stage, type, dates and counts.",
    },
    "consentRows.positionsChange": {
      kind: "help",
      area: "What it can read and change",
      text: "Can open positions and set their target date.",
    },
    "consentRows.companies": {
      kind: "help",
      area: "What it can read and change",
      text: "Each position's companies: in universe, shortlisted, declined, off limits.",
    },
    "consentRows.companiesChange": {
      kind: "help",
      area: "What it can read and change",
      text: "Can add companies from the market, edit them and move their stage.",
    },
    "consentRows.executives": {
      kind: "help",
      area: "What it can read and change",
      text: "Profile, company and status on each position.",
    },
    "consentRows.executivesChange": {
      kind: "help",
      area: "What it can read and change",
      text: "Can add executives, edit them and change their status and stage.",
    },
    "consentRows.tasks": {
      kind: "help",
      area: "What it can read and change",
      text: "What is due on each executive, and for whom.",
    },
    "consentRows.tasksChange": {
      kind: "help",
      area: "What it can read and change",
      text: "Can plan, edit, finish and cancel tasks, as you.",
    },
    "consentRows.meetings": {
      kind: "help",
      area: "What it can read and change",
      text: "Calls with executives, and your free times.",
    },
    "consentRows.meetingsChange": {
      kind: "help",
      area: "What it can read and change",
      text: "Can book, move and cancel calls on your calendar. The executive gets the invite.",
    },
    "consentRows.talentPool": {
      kind: "help",
      area: "What it can read and change",
      text: "The tags your team puts on people.",
    },
    "consentRows.talentPoolChange": {
      kind: "help",
      area: "What it can read and change",
      text: "Can tag people, set their owner, mark them do not contact and add them to a position.",
    },
    "consentRows.notes": {
      kind: "help",
      area: "What it can read and change",
      text: "What your team wrote on companies and executives.",
    },
    "consentRows.notesChange": {
      kind: "help",
      area: "What it can read and change",
      text: "Can add, revise and pin notes, as you.",
    },
    "consentRows.documents": {
      kind: "help",
      area: "What it can read and change",
      text: "CVs and other files on executives.",
    },
    "consentRows.contactDetails": {
      kind: "help",
      area: "What it can read and change",
      text: "Their emails and phone numbers.",
    },
    "consentRows.compensation": {
      kind: "help",
      area: "What it can read and change",
      text: "Their salary, bonus, allowances and incentives, and the position's pay.",
    },
    "consentRows.demographics": {
      kind: "help",
      area: "What it can read and change",
      text: "Local-national status too, as your team recorded them.",
    },
    "consentRequest.theAppIsntOneUncava": {
      kind: "description",
      area: "Consent request",
      text: "The app isn't one Uncava knows, or asked to send you back to an address it never registered.",
    },
    "consentRequest.thisRequestHasExpiredOr": {
      kind: "description",
      area: "Consent request",
      text: "This request has expired or was already answered.",
    },
    "consentRequest.theAppAskedForAccess": {
      kind: "description",
      area: "Consent request",
      text: "The app asked for access Uncava doesn't offer.",
    },
    "consentRequest.uncavaCouldntCompleteTheConnection": {
      kind: "description",
      area: "Consent request",
      text: "Uncava couldn't complete the connection. Try again in a moment.",
    },
    "consentRequest.theAppsRequestWasIncomplete": {
      kind: "description",
      area: "Consent request",
      text: "The app's request was incomplete or not one Uncava accepts.",
    },
    "oAuthConsentPage.readOnlyItCantAdd": {
      kind: "description",
      area: "OAuth consent page",
      text: "Read-only: it can't add, change or delete anything. It reaches only the positions you can open today, and loses them when you do. Disconnect it any time in Settings → Connected AI apps.",
    },
    "oAuthConsentPage.itChangesOnlyWhatYou": {
      kind: "description",
      area: "OAuth consent page",
      text: "It changes only what you ticked, as you, and never removes or deletes anything; each change shows in the record's history. It reaches only the positions you can open today, and loses them when you do. Disconnect it any time in Settings → Connected AI apps.",
    },
    "oAuthConsentPage.alsoAskedToMakeChanges": {
      kind: "description",
      area: "OAuth consent page",
      text: "{clientName} also asked to make changes. Changes from AI apps are off in {workspaceName}. An admin can allow them in Settings → API keys; connect again after that.",
    },
    "oAuthConsentPage.eitherWayYouGoBack": {
      kind: "description",
      area: "OAuth consent page",
      text: "Either way you go back to {redirectHost}.",
    },
  },
);
