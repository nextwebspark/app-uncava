import { describe, expect, it } from "vitest";
import type { ConsentContext } from "../api/types";
import {
  asksForChanges,
  CONSENT_ROWS,
  changeSummary,
  clientLogoOf,
  clientSubtitle,
  consentOutcomeOf,
  grantedScopes,
  initialScopes,
  offeredRows,
  outcomeOf,
  readClientRequest,
  readSummary,
  refusalMessage,
  toggleChange,
  toggleRead,
} from "./consentRequest";

describe("readClientRequest", () => {
  it("keeps the client's request as it came, less any workspace it tried to choose", () => {
    const read = readClientRequest(
      "?response_type=code&client_id=claude&redirect_uri=https%3A%2F%2Fclaude.ai%2Fcb&scope=projects%3Aread&state=s1" +
        "&code_challenge=abc&code_challenge_method=S256&resource=https%3A%2F%2Fbeta.uncava.com%2Fapi%2Fv1%2Fmcp" +
        "&workspace_id=someone-elses",
    );

    expect(read.kind).toBe("request");
    if (read.kind !== "request") return;
    expect(read.clientId).toBe("claude");
    expect(read.redirectUri).toBe("https://claude.ai/cb");
    expect(read.scope).toBe("projects:read");
    expect(read.params.get("code_challenge")).toBe("abc");
    expect(read.params.get("resource")).toBe("https://beta.uncava.com/api/v1/mcp");
    expect(read.params.has("workspace_id")).toBe(false);
  });

  it("reads the authorization server's error, and a request naming no client as one", () => {
    expect(readClientRequest("?error=invalid_client")).toEqual({ kind: "error", code: "invalid_client" });
    expect(readClientRequest("?scope=projects%3Aread")).toEqual({ kind: "error", code: "invalid_request" });
  });
});

describe("initialScopes", () => {
  it("ticks the reads asked for except personal data, which the person opts into, and never a change", () => {
    expect(
      initialScopes([
        "candidates.contacts:read",
        "projects:read",
        "candidates:read",
        "candidates.compensation:read",
        "notes:read",
        "tasks:write",
      ]),
    ).toEqual(["projects:read", "candidates:read"]);
  });
});

describe("offeredRows and asksForChanges", () => {
  it("offers a row for its read or its change, and tells whether anything was asked to change", () => {
    expect(offeredRows(["projects:read", "tasks:write"]).map(({ label }) => label)).toEqual(["Positions", "Tasks"]);
    expect(asksForChanges(["projects:read", "tasks:read"])).toBe(false);
    expect(asksForChanges(["projects:read", "tasks:write"])).toBe(true);
  });

  it("offers no change to documents or to any personal read but notes", () => {
    const changeable = CONSENT_ROWS.filter(({ change }) => change !== null).map(({ label }) => label);
    expect(changeable).toEqual(["Positions", "Companies", "Executives", "Tasks", "Meetings", "Talent pool", "Notes"]);
  });
});

describe("toggleRead and toggleChange", () => {
  const tasks = CONSENT_ROWS.find(({ label }) => label === "Tasks")!;

  it("ticks a change's read with it, and clears the change with its read", () => {
    const changed = toggleChange([], tasks);
    expect(changed).toEqual(["tasks:read", "tasks:write"]);
    expect(toggleChange(changed, tasks)).toEqual(["tasks:read"]);
    expect(toggleRead(changed, tasks)).toEqual([]);
    expect(toggleRead([], tasks)).toEqual(["tasks:read"]);
  });
});

describe("grantedScopes", () => {
  it("sends reads then changes, only what was asked for, and no change where the workspace refuses them", () => {
    const ticked = ["tasks:write", "projects:read", "tasks:read", "notes:read"] as const;
    const requested = ["projects:read", "tasks:read", "tasks:write"] as const;
    expect(grantedScopes(ticked, requested, true)).toEqual(["projects:read", "tasks:read", "tasks:write"]);
    expect(grantedScopes(ticked, requested, false)).toEqual(["projects:read", "tasks:read"]);
  });
});

describe("outcomeOf", () => {
  it("tells a code from the person's no and from the server's refusal", () => {
    expect(outcomeOf("https://claude.ai/cb?code=c1&state=s&iss=x")).toBe("granted");
    expect(outcomeOf("http://127.0.0.1:33418/cb?error=access_denied&state=s")).toBe("denied");
    expect(outcomeOf("https://claude.ai/cb?error=invalid_scope&state=s")).toBe("failed");
  });
});

describe("readSummary and changeSummary", () => {
  it("lists what was granted in the rows' own order, a change reading what it changes too", () => {
    expect(readSummary(["candidates:read", "projects:read", "companies:read"])).toBe(
      "positions, companies and executives",
    );
    expect(readSummary(["projects:read"])).toBe("positions");
    expect(readSummary(["projects:read", "notes:write"])).toBe("positions and notes");
    expect(changeSummary(["projects:read"])).toBeNull();
    expect(changeSummary(["tasks:write", "notes:write", "tasks:read"])).toBe("tasks and notes");
  });
});

describe("clientSubtitle", () => {
  const base: ConsentContext = {
    clientId: "x",
    clientName: "x",
    clientKind: "DCR",
    clientHost: null,
    verified: false,
    clientUri: null,
    logoUri: null,
    redirectHost: "127.0.0.1:33418",
    requestedScopes: [],
    workspaces: [],
  };

  it("names a document's host, says a registration is self-made, and falls back to the app's site", () => {
    expect(clientSubtitle({ ...base, clientKind: "CIMD", clientHost: "claude.ai" })).toBe("claude.ai");
    expect(clientSubtitle(base)).toBe("Registered itself");
    const seeded = { ...base, clientKind: "SEEDED" as const, clientUri: "https://chatgpt.com/apps" };
    expect(clientSubtitle(seeded)).toBe("chatgpt.com");
  });
});

describe("refusalMessage", () => {
  it("never repeats what the server described, only what its code means", () => {
    expect(refusalMessage("OAUTH_CLIENT_NOT_FOUND")).toMatch(/never registered/);
    expect(refusalMessage("anything else")).toMatch(/not one Uncava accepts/);
  });
});

describe("clientLogoOf", () => {
  const verifiedDocument = (clientHost: string, logoUri: string | null = null): ConsentContext => ({
    clientId: `https://${clientHost}/oauth/client.json`,
    clientName: "x",
    clientKind: "CIMD",
    clientHost,
    verified: true,
    clientUri: null,
    logoUri,
    redirectHost: clientHost,
    requestedScopes: [],
    workspaces: [],
  });

  it("draws Claude's and ChatGPT's own marks only for a document the server verified on their host", () => {
    expect(clientLogoOf(verifiedDocument("claude.ai"))).toEqual({ kind: "mark", mark: "claude" });
    expect(clientLogoOf(verifiedDocument("chatgpt.com"))).toEqual({ kind: "mark", mark: "chatgpt" });
    expect(clientLogoOf(verifiedDocument("cursor.com"))).toBeNull();
    expect(clientLogoOf({ ...verifiedDocument("claude.ai"), verified: false })).toBeNull();
  });

  it("takes another verified app's logo only over https", () => {
    expect(clientLogoOf(verifiedDocument("cursor.com", "https://cursor.com/logo.svg"))).toEqual({
      kind: "url",
      url: "https://cursor.com/logo.svg",
    });
    expect(clientLogoOf(verifiedDocument("cursor.com", "http://cursor.com/logo.svg"))).toBeNull();
    expect(clientLogoOf(verifiedDocument("cursor.com", "not a url"))).toBeNull();
  });

  it("never for a self-registered app, even one naming itself Claude with Claude's logo", () => {
    expect(
      clientLogoOf({
        ...verifiedDocument("claude.ai", "https://claude.ai/logo.svg"),
        clientKind: "DCR",
        clientHost: null,
        clientName: "Claude",
        verified: false,
      }),
    ).toBeNull();
  });
});

describe("consentOutcomeOf", () => {
  it("reads the server's answer against the button pressed", () => {
    expect(consentOutcomeOf("https://claude.ai/cb?code=c", "allow", "Al-Futtaim", ["projects:read"])).toEqual({
      kind: "allowed",
      workspaceName: "Al-Futtaim",
      scopes: ["projects:read"],
    });
    expect(consentOutcomeOf("https://claude.ai/cb?error=access_denied", "deny", "Al-Futtaim", [])).toEqual({
      kind: "denied",
    });
  });

  it("calls an access_denied after Allow the server's refusal, never the person's own no", () => {
    expect(consentOutcomeOf("https://claude.ai/cb?error=access_denied", "allow", "Al-Futtaim", ["projects:read"]))
      .toEqual({ kind: "notConnected" });
    expect(consentOutcomeOf("https://claude.ai/cb?error=invalid_scope", "allow", "Al-Futtaim", [])).toEqual({
      kind: "notConnected",
    });
  });
});
