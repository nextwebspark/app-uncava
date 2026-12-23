import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError } from "../../../lib/apiClient";
import type { User } from "../../auth/api/types";
import * as consentApi from "../api/oauthConsentApi";
import type { ConsentContext } from "../api/types";
import { returnToClient } from "../lib/clientRedirect";
import { OAuthConsentPage } from "./OAuthConsentPage";

const auth: { user: User | null; loading: boolean; signOut: () => Promise<void> } = {
  user: null,
  loading: false,
  signOut: vi.fn(),
};
vi.mock("../../auth/AuthProvider", () => ({ useAuth: () => auth }));
vi.mock("../api/oauthConsentApi");
vi.mock("../lib/clientRedirect");

const REQUEST =
  "?response_type=code&client_id=claude&redirect_uri=https%3A%2F%2Fclaude.ai%2Fcb" +
  "&scope=projects%3Aread+companies%3Aread+candidates%3Aread+candidates.contacts%3Aread&state=client-state" +
  "&code_challenge=abc&code_challenge_method=S256&resource=https%3A%2F%2Fbeta.uncava.com%2Fapi%2Fv1%2Fmcp";

const staff = (workspaceId = "ws-af"): User =>
  ({
    id: "u1",
    email: "yara@alfuttaim.com",
    fullName: "Yara Haddad",
    emailVerified: true,
    workspace: { id: workspaceId, name: "Al-Futtaim", roles: ["ADMIN"] },
    workspaces: [],
    pendingInvitations: [],
  }) as unknown as User;

const context = (overrides: Partial<ConsentContext> = {}): ConsentContext => ({
  clientId: "claude",
  clientName: "Claude",
  clientKind: "CIMD",
  clientHost: "claude.ai",
  verified: true,
  clientUri: "https://claude.ai",
  logoUri: null,
  redirectHost: "claude.ai",
  requestedScopes: ["projects:read", "companies:read", "candidates:read", "candidates.contacts:read"],
  workspaces: [{ id: "ws-af", name: "Al-Futtaim", eligible: true, changesAllowed: false }],
  ...overrides,
});

/** The login route as far as the consent screen cares: it signs in and returns to `from`, as LoginPage does. */
function LoginStub() {
  const location = useLocation();
  const navigate = useNavigate();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  return (
    <div>
      <p>Sign in to continue to {from}</p>
      <button
        type="button"
        onClick={() => {
          auth.user = staff();
          navigate(from, { replace: true });
        }}
      >
        Sign in
      </button>
    </div>
  );
}

const renderAt = (search: string) =>
  render(
    <MemoryRouter initialEntries={[`/oauth/consent${search}`]}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Routes>
          <Route path="/oauth/consent" element={<OAuthConsentPage />} />
          <Route path="/login" element={<LoginStub />} />
          <Route path="/" element={<p>Projects</p>} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  );

describe("OAuthConsentPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.user = staff();
    auth.loading = false;
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(context());
  });

  it("sends a signed-out visitor to sign in and back to the request with every parameter intact", async () => {
    auth.user = null;
    const user = userEvent.setup();
    renderAt(REQUEST);

    expect(await screen.findByText(`Sign in to continue to /oauth/consent${REQUEST}`)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Claude wants to read your Uncava data")).toBeInTheDocument();
    expect(consentApi.getConsentContext).toHaveBeenCalledWith(
      "claude",
      "https://claude.ai/cb",
      "projects:read companies:read candidates:read candidates.contacts:read",
    );
  });

  it("offers what was asked, personal data unticked, and allows with the ticked scopes", async () => {
    vi.mocked(consentApi.storeAuthorizationRequest).mockResolvedValue({
      clientId: "claude",
      state: "stored-state",
      requestedScopes: [],
      workspaceId: "ws-af",
    });
    vi.mocked(consentApi.answerConsent).mockResolvedValue({ redirectUri: "https://claude.ai/cb?code=c1&state=s" });
    const user = userEvent.setup();
    renderAt(REQUEST);

    expect(await screen.findByRole("checkbox", { name: "Read positions" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("checkbox", { name: "Read contact details" })).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByRole("checkbox", { name: "Read compensation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /^Change/ })).not.toBeInTheDocument();
    expect(screen.getByText(/^Read-only: it can't add, change or delete anything/)).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Read companies" }));
    await user.click(screen.getByRole("button", { name: "Allow" }));

    expect(await screen.findByText("Claude is connected")).toBeInTheDocument();
    expect(screen.getByText(/read positions and executives in Al-Futtaim/)).toBeInTheDocument();
    const stored = vi.mocked(consentApi.storeAuthorizationRequest).mock.calls[0];
    expect(stored[0].get("code_challenge")).toBe("abc");
    expect(stored[1]).toBe("ws-af");
    expect(consentApi.answerConsent).toHaveBeenCalledWith("claude", "stored-state", [
      "projects:read",
      "candidates:read",
    ]);
    expect(returnToClient).toHaveBeenCalledWith("https://claude.ai/cb?code=c1&state=s");
  });

  it("connects the workspace picked, not the session's", async () => {
    auth.user = staff("ws-af");
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({
        workspaces: [
          { id: "ws-af", name: "Al-Futtaim", eligible: true, changesAllowed: false },
          { id: "ws-meridian", name: "Meridian Search Partners", eligible: true, changesAllowed: false },
          { id: "ws-portal", name: "Client portal", eligible: false, changesAllowed: false },
        ],
      }),
    );
    vi.mocked(consentApi.storeAuthorizationRequest).mockResolvedValue({
      clientId: "claude",
      state: "s2",
      requestedScopes: [],
      workspaceId: "ws-meridian",
    });
    vi.mocked(consentApi.answerConsent).mockResolvedValue({ redirectUri: "https://claude.ai/cb?code=c2" });
    const user = userEvent.setup();
    renderAt(REQUEST);

    expect(await screen.findByRole("radio", { name: "Al-Futtaim" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByRole("radio", { name: "Client portal" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Meridian Search Partners" }));
    await user.click(screen.getByRole("button", { name: "Allow" }));

    await waitFor(() => expect(consentApi.storeAuthorizationRequest).toHaveBeenCalled());
    expect(vi.mocked(consentApi.storeAuthorizationRequest).mock.calls[0][1]).toBe("ws-meridian");
  });

  it("offers each change unticked where the workspace allows it, and sends a ticked change with its read", async () => {
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({
        requestedScopes: ["projects:read", "tasks:read", "meetings:read", "tasks:write", "meetings:write"],
        workspaces: [{ id: "ws-af", name: "Al-Futtaim", eligible: true, changesAllowed: true }],
      }),
    );
    vi.mocked(consentApi.storeAuthorizationRequest).mockResolvedValue({
      clientId: "claude",
      state: "s4",
      requestedScopes: [],
      workspaceId: "ws-af",
    });
    vi.mocked(consentApi.answerConsent).mockResolvedValue({ redirectUri: "https://claude.ai/cb?code=c4" });
    const user = userEvent.setup();
    renderAt(REQUEST);

    expect(await screen.findByText("Claude wants to read and change your Uncava data")).toBeInTheDocument();
    expect(screen.getByText("What it can read and change")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Change tasks" })).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByRole("checkbox", { name: "Change positions" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Read tasks" }));
    await user.click(screen.getByRole("checkbox", { name: "Change tasks" }));
    await user.click(screen.getByRole("checkbox", { name: "Change meetings" }));
    expect(screen.getByRole("checkbox", { name: "Read tasks" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Can plan, edit, finish and cancel tasks, as you.")).toBeInTheDocument();
    expect(screen.getByText("Sends invites")).toBeInTheDocument();
    expect(screen.getByText(/^It changes only what you ticked, as you/)).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Read meetings" }));
    expect(screen.getByRole("checkbox", { name: "Change meetings" })).toHaveAttribute("aria-checked", "false");
    await user.click(screen.getByRole("button", { name: "Allow" }));

    expect(await screen.findByText(/read positions and tasks, and change tasks, in Al-Futtaim/)).toBeInTheDocument();
    expect(consentApi.answerConsent).toHaveBeenCalledWith("claude", "s4", ["projects:read", "tasks:read", "tasks:write"]);
  });

  it("offers no change where the workspace has not allowed them, says who can, and never sends one", async () => {
    auth.user = staff("ws-af");
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({
        requestedScopes: ["projects:read", "tasks:read", "tasks:write"],
        workspaces: [
          { id: "ws-af", name: "Al-Futtaim", eligible: true, changesAllowed: true },
          { id: "ws-meridian", name: "Meridian Search Partners", eligible: true, changesAllowed: false },
        ],
      }),
    );
    vi.mocked(consentApi.storeAuthorizationRequest).mockResolvedValue({
      clientId: "claude",
      state: "s5",
      requestedScopes: [],
      workspaceId: "ws-meridian",
    });
    vi.mocked(consentApi.answerConsent).mockResolvedValue({ redirectUri: "https://claude.ai/cb?code=c5" });
    const user = userEvent.setup();
    renderAt(REQUEST);

    await user.click(await screen.findByRole("checkbox", { name: "Change tasks" }));
    await user.click(screen.getByRole("radio", { name: /Meridian Search Partners/ }));

    expect(screen.getByRole("radio", { name: /Meridian Search Partners/ })).toHaveTextContent("AI changes off");
    expect(screen.queryByRole("checkbox", { name: "Change tasks" })).not.toBeInTheDocument();
    expect(screen.getByText("What it can read")).toBeInTheDocument();
    expect(
      screen.getByText(/Claude also asked to make changes. Changes from AI apps are off in Meridian Search Partners/),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Read-only/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Allow" }));

    await waitFor(() =>
      expect(consentApi.answerConsent).toHaveBeenCalledWith("claude", "s5", ["projects:read", "tasks:read"]),
    );
  });

  it("lets a change asked for without its read bring the read, which is not the person's to tick", async () => {
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({
        requestedScopes: ["candidates:write"],
        workspaces: [{ id: "ws-af", name: "Al-Futtaim", eligible: true, changesAllowed: true }],
      }),
    );
    vi.mocked(consentApi.storeAuthorizationRequest).mockResolvedValue({
      clientId: "claude",
      state: "s6",
      requestedScopes: [],
      workspaceId: "ws-af",
    });
    vi.mocked(consentApi.answerConsent).mockResolvedValue({ redirectUri: "https://claude.ai/cb?code=c6" });
    const user = userEvent.setup();
    renderAt(REQUEST);

    const read = await screen.findByRole("checkbox", { name: "Read executives" });
    expect(read).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "Allow" })).toBeDisabled();

    await user.click(read);
    expect(read).toHaveAttribute("aria-checked", "false");
    await user.click(screen.getByRole("checkbox", { name: "Change executives" }));
    expect(read).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("button", { name: "Allow" }));

    expect(await screen.findByText(/read executives, and change executives, in Al-Futtaim/)).toBeInTheDocument();
    expect(consentApi.answerConsent).toHaveBeenCalledWith("claude", "s6", ["candidates:write"]);
  });

  it("denies with no scope, and the client is sent its access_denied", async () => {
    vi.mocked(consentApi.storeAuthorizationRequest).mockResolvedValue({
      clientId: "claude",
      state: "s3",
      requestedScopes: [],
      workspaceId: "ws-af",
    });
    vi.mocked(consentApi.answerConsent).mockResolvedValue({
      redirectUri: "https://claude.ai/cb?error=access_denied&state=s",
    });
    const user = userEvent.setup();
    renderAt(REQUEST);

    await user.click(await screen.findByRole("button", { name: "Deny" }));

    expect(await screen.findByText(/was told no and can neither read nor change anything/)).toBeInTheDocument();
    expect(consentApi.answerConsent).toHaveBeenCalledWith("claude", "s3", []);
    expect(returnToClient).toHaveBeenCalledWith("https://claude.ai/cb?error=access_denied&state=s");
  });

  it("shows a pure client representative the refused state and asks nothing", async () => {
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({ workspaces: [{ id: "ws-af", name: "Al-Futtaim", eligible: false, changesAllowed: false }] }),
    );
    renderAt(REQUEST);

    expect(await screen.findByText("AI apps are for your firm's staff")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Allow" })).not.toBeInTheDocument();
    expect(consentApi.storeAuthorizationRequest).not.toHaveBeenCalled();
  });

  it("warns that a self-registered app is unverified, naming where it sends you", async () => {
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({
        clientName: "my-agent",
        clientKind: "DCR",
        clientHost: null,
        verified: false,
        redirectHost: "127.0.0.1:33418",
      }),
    );
    renderAt(REQUEST);

    expect(await screen.findByText("Uncava can't confirm who made this app")).toBeInTheDocument();
    expect(screen.getByText("Unverified")).toBeInTheDocument();
    expect(screen.getByText("Registered itself")).toBeInTheDocument();
  });

  it("draws a verified app's own logo, and never a self-registered app's", async () => {
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({ clientName: "Cursor", clientHost: "cursor.com", logoUri: "https://cursor.com/logo.svg" }),
    );
    const { container, unmount } = renderAt(REQUEST);
    await screen.findByText("Cursor wants to read your Uncava data");
    expect(container.querySelector("img[src^=\"https:\"]")).toHaveAttribute("src", "https://cursor.com/logo.svg");
    unmount();

    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({ clientKind: "DCR", clientHost: null, verified: false, logoUri: "https://cursor.com/logo.svg" }),
    );
    const unverified = renderAt(REQUEST);
    await screen.findByText("Uncava can't confirm who made this app");
    expect(unverified.container.querySelector("img[src^=\"https:\"]")).toBeNull();
  });

  it("draws Claude's own mark for Claude's verified document, and ChatGPT's for ChatGPT's", async () => {
    const { container, unmount } = renderAt(REQUEST);
    await screen.findByText("Claude wants to read your Uncava data");
    expect(container.querySelector("[data-mark]")).toHaveAttribute("data-mark", "claude");
    unmount();

    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({
        clientId: "https://chatgpt.com/oauth/x/client.json",
        clientName: "ChatGPT",
        clientHost: "chatgpt.com",
      }),
    );
    const chatgpt = renderAt(REQUEST);
    await screen.findByText("ChatGPT wants to read your Uncava data");
    expect(chatgpt.container.querySelector("[data-mark]")).toHaveAttribute("data-mark", "chatgpt");
  });

  it("gives a self-registered app calling itself Claude a letter, never Claude's mark", async () => {
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({ clientKind: "DCR", clientHost: null, verified: false, logoUri: "https://claude.ai/logo.svg" }),
    );
    const { container } = renderAt(REQUEST);
    await screen.findByText("Uncava can't confirm who made this app");
    expect(container.querySelector("[data-mark]")).toHaveAttribute("data-mark", "letter");
  });

  it("keeps the authorization server's code when it refuses the send itself", async () => {
    vi.mocked(consentApi.storeAuthorizationRequest).mockRejectedValue(
      new ApiRequestError({ code: "invalid_client", detail: "internal", status: 400, correlationId: "c" }),
    );
    const user = userEvent.setup();
    renderAt(REQUEST);

    await user.click(await screen.findByRole("button", { name: "Allow" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/never registered/);
    expect(returnToClient).not.toHaveBeenCalled();
  });

  it("asks an unverified account to verify first rather than dropping the request", async () => {
    auth.user = { ...staff(), emailVerified: false } as User;
    renderAt(REQUEST);

    expect(await screen.findByText("Verify your email first")).toBeInTheDocument();
    expect(consentApi.getConsentContext).not.toHaveBeenCalled();
  });

  it("names the client contact's own workspace when refusing, not the first one listed", async () => {
    auth.user = staff("ws-b");
    vi.mocked(consentApi.getConsentContext).mockResolvedValue(
      context({
        workspaces: [
          { id: "ws-a", name: "First Firm", eligible: false, changesAllowed: false },
          { id: "ws-b", name: "Second Firm", eligible: false, changesAllowed: false },
        ],
      }),
    );
    renderAt(REQUEST);

    expect(await screen.findByText(/client contact of Second Firm/)).toBeInTheDocument();
  });

  it("shows an unknown client or redirect as an error and never sends the browser anywhere", async () => {
    vi.mocked(consentApi.getConsentContext).mockRejectedValue(
      new ApiRequestError({ code: "OAUTH_CLIENT_NOT_FOUND", detail: "internal", status: 404, correlationId: "c" }),
    );
    renderAt(REQUEST);

    expect(await screen.findByRole("alert")).toHaveTextContent(/never registered/);
    expect(returnToClient).not.toHaveBeenCalled();
  });

  it("shows the authorization server's own error without asking anyone to sign in", async () => {
    auth.user = null;
    renderAt("?error=invalid_request");

    expect(await screen.findByText("This connection can't go ahead")).toBeInTheDocument();
    expect(consentApi.getConsentContext).not.toHaveBeenCalled();
  });
});
