import { defineWording } from "../../lib/wording/wording";

/** The Theme words: sentences rewordable from Platform → Wording, a control's words translated with the release. */
export const themeWording = defineWording(
  "theme",
  { page: "Theme" },
  {
    "themeToggle.switchToLightMode": { kind: "control", area: "Theme toggle", text: "Switch to light mode" },
    "themeToggle.switchToDarkMode": { kind: "control", area: "Theme toggle", text: "Switch to dark mode" },
  },
);
