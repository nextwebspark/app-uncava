import type { IntegrationProvider } from "../api/types";
import { settingsWording } from "../wording";

/** What Settings → Integrations says about each provider, as `Settings.dc.html` words it. */
export interface IntegrationProviderCopy {
  title: string;
  short: string;
  covers: string;
  /** Where the admin registers their own app. */
  console: string;
  registerHint: string;
  idLabel: string;
  secretLabel: string;
  scopesNoun: string;
  grantScopesTitle: string;
  copyAllScopesLabel: string;
  setupDetailsLabel: string;
  copyIdLabel: string;
  newSecretLabel: string;
  /** The same, starting a sentence: "Scopes copied". */
  scopesLabel: string;
  onceNote: string;
  sharedSetup: string;
  sharedGuide: string;
  /** Where a refused secret was most likely deleted. */
  secretHome: string;
  /** @untranslated What a connection is, as the sentences that count them choose their words by. */
  connects: "mailbox" | "zoomAccount";
  /** Its calendars sync, so while calendar sync is on Recall its keys are handed to Recall.ai. */
  syncsCalendars: boolean;
}

export const INTEGRATION_PROVIDERS: Record<IntegrationProvider, IntegrationProviderCopy> = {
  GOOGLE: {
    get title() { return settingsWording.text("integrationProviders.googleWorkspace"); },
    short: "Google",
    get covers() { return settingsWording.text("integrationProviders.gmailAndGoogleCalendar"); },
    get console() { return settingsWording.text("integrationProviders.theGoogleCloudConsole"); },
    get registerHint() { return settingsWording.text("integrationProviders.googleAuthPlatformClientsCreate"); },
    get idLabel() { return settingsWording.text("integrationProviders.clientId"); },
    get secretLabel() { return settingsWording.text("integrationProviders.clientSecret"); },
    get grantScopesTitle() { return settingsWording.text("integrationProviders.grantScopes"); },
    get copyAllScopesLabel() { return settingsWording.text("integrationProviders.copyAllScopes"); },
    get setupDetailsLabel() { return settingsWording.text("integrationProviders.setupDetailsScopes"); },
    get copyIdLabel() { return settingsWording.text("integrationProviders.copyClientId"); },
    get newSecretLabel() { return settingsWording.text("integrationProviders.newClientSecret"); },
    get scopesNoun() { return settingsWording.text("integrationProviders.scopes"); },
    get scopesLabel() { return settingsWording.text("integrationProviders.scopesHeading"); },
    get onceNote() { return settingsWording.text("integrationProviders.googleShowsTheSecretOnce"); },
    get sharedSetup() { return settingsWording.text("integrationProviders.yourGoogleWorkspaceAdminMarks"); },
    get sharedGuide() { return settingsWording.text("integrationProviders.howToTrustUncava"); },
    secretHome: "Google",
    connects: "mailbox",
    syncsCalendars: true,
  },
  MICROSOFT: {
    get title() { return settingsWording.text("integrationProviders.microsoft365"); },
    short: "Microsoft",
    get covers() { return settingsWording.text("integrationProviders.outlookMailAndCalendarTeams"); },
    get console() { return settingsWording.text("integrationProviders.theMicrosoftEntraAdminCenter"); },
    get registerHint() { return settingsWording.text("integrationProviders.appRegistrationsNewRegistrationAccounts"); },
    get idLabel() { return settingsWording.text("integrationProviders.applicationClientId"); },
    get secretLabel() { return settingsWording.text("integrationProviders.clientSecretValue"); },
    get grantScopesTitle() { return settingsWording.text("integrationProviders.grantApiPermissions"); },
    get copyAllScopesLabel() { return settingsWording.text("integrationProviders.copyAllApiPermissions"); },
    get setupDetailsLabel() { return settingsWording.text("integrationProviders.setupDetailsApiPermissions"); },
    get copyIdLabel() { return settingsWording.text("integrationProviders.copyApplicationClientId"); },
    get newSecretLabel() { return settingsWording.text("integrationProviders.newClientSecretValue"); },
    get scopesNoun() { return settingsWording.text("integrationProviders.apiPermissions"); },
    get scopesLabel() { return settingsWording.text("integrationProviders.apiPermissions"); },
    get onceNote() { return settingsWording.text("integrationProviders.pasteTheValueColumnNot"); },
    get sharedSetup() { return settingsWording.text("integrationProviders.sendThisLinkToYour"); },
    get sharedGuide() { return settingsWording.text("integrationProviders.whatItSees"); },
    secretHome: "Entra",
    connects: "mailbox",
    syncsCalendars: true,
  },
  ZOOM: {
    title: "Zoom",
    short: "Zoom",
    get covers() { return settingsWording.text("integrationProviders.zoomLinksInBookA"); },
    get console() { return settingsWording.text("integrationProviders.theZoomAppMarketplace"); },
    get registerHint() { return settingsWording.text("integrationProviders.developBuildAppGeneralApp"); },
    get idLabel() { return settingsWording.text("integrationProviders.clientId"); },
    get secretLabel() { return settingsWording.text("integrationProviders.clientSecret"); },
    get grantScopesTitle() { return settingsWording.text("integrationProviders.grantScopes"); },
    get copyAllScopesLabel() { return settingsWording.text("integrationProviders.copyAllScopes"); },
    get setupDetailsLabel() { return settingsWording.text("integrationProviders.setupDetailsScopes"); },
    get copyIdLabel() { return settingsWording.text("integrationProviders.copyClientId"); },
    get newSecretLabel() { return settingsWording.text("integrationProviders.newClientSecret"); },
    get scopesNoun() { return settingsWording.text("integrationProviders.scopes"); },
    get scopesLabel() { return settingsWording.text("integrationProviders.scopesHeading"); },
    get onceNote() { return settingsWording.text("integrationProviders.regeneratingItInZoomStops"); },
    get sharedSetup() { return settingsWording.text("integrationProviders.eachConsultantConnectsTheirOwn"); },
    get sharedGuide() { return settingsWording.text("integrationProviders.setupGuide"); },
    secretHome: "Zoom",
    connects: "zoomAccount",
    syncsCalendars: false,
  },
};
