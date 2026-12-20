import { defineWording } from "../../lib/wording/wording";

export const extensionWording = defineWording(
  "extension",
  { page: "Browser extension" },
  {
    "extensionConnectPage.youCanCloseThisTab": {
      kind: "description",
      area: "Extension connect page",
      text: "You can close this tab. Open the extension from your toolbar, or press ⌥⇧L, on any company page to capture it into a mandate.",
    },
    "extensionConnectPage.handingTheSessionToThe": {
      kind: "description",
      area: "Extension connect page",
      text: "Handing the session to the extension.",
    },
    "extensionConnectPage.tooManyAttemptsToConnect": {
      kind: "error",
      area: "Extension connect page",
      text: "Too many attempts to connect the extension. Try again in an hour.",
    },
    "extensionConnectPage.theWorkspaceCouldNotCreate": {
      kind: "error",
      area: "Extension connect page",
      text: "The workspace could not create a session for the extension.",
    },
    "extensionConnectPage.couldNotReachTheExtension": {
      kind: "description",
      area: "Extension connect page",
      text: "This page could not reach Uncava Capture. Add it from the Chrome Web Store, then come back and try again. If it is already installed, check it is turned on at chrome://extensions.",
    },
    "captureExtensionCard.installTitle": {
      kind: "banner",
      area: "Home: get the extension",
      text: "Save executives from LinkedIn in one click",
    },
    "captureExtensionCard.installBody": {
      kind: "banner",
      area: "Home: get the extension",
      text: "UNCAVA Capture adds a side panel to Chrome: on a LinkedIn profile or company page, file the person or company into a position without leaving the page.",
    },
    "captureExtensionCard.connectBody": {
      kind: "banner",
      area: "Home: get the extension",
      text: "The extension is installed. Connect it to this workspace once, and it is ready on every LinkedIn profile and company page.",
    },
    "captureExtensionHint.pipelineEmpty": {
      kind: "empty-state",
      area: "Pipeline view",
      text: "Reading profiles on LinkedIn? Save them here in one click with UNCAVA Capture.",
    },
    "captureExtensionCard.connectUncavaCapture": {
      kind: "control",
      area: "Capture extension card",
      text: "Connect UNCAVA Capture",
    },
    "captureExtensionCard.connect": { kind: "control", area: "Capture extension card", text: "Connect" },
    "common.addToChrome": { kind: "control", area: "Shared", text: "Add to Chrome" },
    "captureExtensionCard.notNow": { kind: "control", area: "Capture extension card", text: "Not now" },
    "extensionConnectPage.uncavaCaptureIsConnected": {
      kind: "control",
      area: "Extension connect page",
      text: "Uncava Capture is connected",
    },
    "extensionConnectPage.itAppearsInSettingsActive": {
      kind: "description",
      area: "Extension connect page",
      text: "It appears in Settings → Active sessions as <span>Uncava Capture</span>, and you can end it there at any time without signing out of this browser.",
    },
    "extensionConnectPage.extensionNotDetected": {
      kind: "control",
      area: "Extension connect page",
      text: "Extension not detected",
    },
    "extensionConnectPage.tryAgain": { kind: "control", area: "Extension connect page", text: "Try again" },
    "extensionConnectPage.couldNotConnectTheExtension": {
      kind: "control",
      area: "Extension connect page",
      text: "Could not connect the extension",
    },
    "extensionConnectPage.connectingUncavaCapture": {
      kind: "control",
      area: "Extension connect page",
      text: "Connecting Uncava Capture…",
    },
  },
);
