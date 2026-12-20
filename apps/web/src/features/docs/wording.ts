import { defineWording } from "../../lib/wording/wording";

/** The Developer docs words: sentences rewordable from Platform → Wording, a control's words translated with the release. */
export const docsWording = defineWording(
  "docs",
  { page: "Developer docs" },
  {
    "mcpGuidePage.docs": { kind: "control", area: "MCP guide page", text: "Docs" },
  },
);
