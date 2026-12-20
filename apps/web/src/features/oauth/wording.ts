import { defineWording } from "../../lib/wording/wording";

export const connectAppWording = defineWording(
  "connectApp",
  { page: "Connect an app" },
  {
    "consentOutcomes.wasToldNoAndCan": {
      kind: "description",
      area: "Consent outcomes",
      text: "{clientName} was told no and can read nothing. You can close this window.",
    },
    "consentOutcomes.uncavaCouldntConnectAndIt": {
      kind: "description",
      area: "Consent outcomes",
      text: "Uncava couldn't connect {clientName}, and it can read nothing. Start the connection again from the app.",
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
    "oAuthConsentPage.eitherWayYouGoBack": {
      kind: "description",
      area: "OAuth consent page",
      text: "Either way you go back to {redirectHost}.",
    },
    "consentFrame.loading": { kind: "control", area: "Consent frame", text: "Loading" },
    "consentOutcomes.clientNameIsConnected": {
      kind: "control",
      area: "Consent outcomes",
      text: "{clientName} is connected",
    },
    "consentOutcomes.itCanNowReadGrantedSummary": {
      kind: "description",
      area: "Consent outcomes",
      text: "It can now read {grantedSummary} in {workspaceName}. You can close this window.",
    },
    "consentOutcomes.itAppearsInSettingsConnected": {
      kind: "description",
      area: "Consent outcomes",
      text: "It appears in Settings → Connected AI apps, where you can disconnect it at any time.",
    },
    "consentOutcomes.notConnected": { kind: "control", area: "Consent outcomes", text: "Not connected" },
    "consentOutcomes.aiAppsAreForYour": {
      kind: "control",
      area: "Consent outcomes",
      text: "AI apps are for your firm's staff",
    },
    "consentOutcomes.verifyYourEmailFirst": {
      kind: "control",
      area: "Consent outcomes",
      text: "Verify your email first",
    },
    "consentOutcomes.resendTheLink": { kind: "control", area: "Consent outcomes", text: "Resend the link" },
    "consentOutcomes.thisConnectionCantGoAhead": {
      kind: "control",
      area: "Consent outcomes",
      text: "This connection can't go ahead",
    },
    "consentOutcomes.backToUncava": { kind: "control", area: "Consent outcomes", text: "Back to Uncava" },
    "scopeChoices.personalData": { kind: "control", area: "Scope choices", text: "Personal data" },
    "common.workspace": { kind: "control", area: "Shared", text: "Workspace" },
    "consentRequest.positions": { kind: "control", area: "Consent request", text: "Positions" },
    "consentRequest.titleStageTypeDatesAnd": {
      kind: "description",
      area: "Consent request",
      text: "Title, stage, type, dates and counts.",
    },
    "consentRequest.companies": { kind: "control", area: "Consent request", text: "Companies" },
    "consentRequest.eachPositionsCompaniesInUniverse": {
      kind: "description",
      area: "Consent request",
      text: "Each position's companies: in universe, shortlisted and declined.",
    },
    "consentRequest.executives": { kind: "control", area: "Consent request", text: "Executives" },
    "consentRequest.eachPositionsExecutivesProfileCompany": {
      kind: "description",
      area: "Consent request",
      text: "Each position's executives: profile, company and status.",
    },
    "consentRequest.contactDetails": { kind: "control", area: "Consent request", text: "Contact details" },
    "consentRequest.theirEmailsAndPhoneNumbers": {
      kind: "description",
      area: "Consent request",
      text: "Their emails and phone numbers.",
    },
    "consentRequest.compensation": { kind: "control", area: "Consent request", text: "Compensation" },
    "consentRequest.theirSalaryBonusAllowancesAnd": {
      kind: "description",
      area: "Consent request",
      text: "Their salary, bonus, allowances and incentives.",
    },
    "consentRequest.genderNationalityAndLocalNational": {
      kind: "control",
      area: "Consent request",
      text: "Gender, nationality and local-national status",
    },
    "consentRequest.genderNationalityAndLocalNationalStatus": {
      kind: "description",
      area: "Consent request",
      text: "Gender, nationality and local-national status your team recorded.",
    },
    "consentRequest.nothing": { kind: "control", area: "Consent request", text: "nothing" },
    "consentRequest.registeredItself": { kind: "control", area: "Consent request", text: "Registered itself" },
    "oAuthConsentPage.theApp": { kind: "control", area: "OAuth consent page", text: "The app" },
    "oAuthConsentPage.clientNameWantsToReadYour": {
      kind: "control",
      area: "OAuth consent page",
      text: "{clientName} wants to read your Uncava data",
    },
    "oAuthConsentPage.verified": { kind: "control", area: "OAuth consent page", text: "Verified" },
    "oAuthConsentPage.unverified": { kind: "control", area: "OAuth consent page", text: "Unverified" },
    "oAuthConsentPage.uncavaCantConfirmWhoMade": {
      kind: "description",
      area: "OAuth consent page",
      text: "Uncava can't confirm who made this app",
    },
    "oAuthConsentPage.itRegisteredItselfAndWill": {
      kind: "description",
      area: "OAuth consent page",
      text: "It registered itself and will send you back to <code>{redirectHost}</code>. Allow it only if you set it up yourself or your firm told you to.",
    },
    "oAuthConsentPage.notYou": { kind: "control", area: "OAuth consent page", text: "Not you?" },
    "oAuthConsentPage.whatItCanRead": { kind: "description", area: "OAuth consent page", text: "What it can read" },
    "oAuthConsentPage.deny": { kind: "control", area: "OAuth consent page", text: "Deny" },
    "oAuthConsentPage.allow": { kind: "control", area: "OAuth consent page", text: "Allow" },
  },
);
