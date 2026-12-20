import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setWorkspaceMode } from "../../lib/language/languageStore";
import { defineWording } from "../../lib/wording/wording";
import { aUser, aWorkspace } from "../../test/fixtures/user";
import * as authApi from "./api/authApi";
import { AuthProvider, useAuth } from "./AuthProvider";

vi.mock("./api/authApi");
vi.mock("../../lib/apiClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/apiClient")>()),
  restoreSession: vi.fn(),
  setAccessToken: vi.fn(),
}));

const { restoreSession } = await import("../../lib/apiClient");

const texts = defineWording("authModeTest", { page: "Test" }, {
  "test.contact": { kind: "control", area: "Test", text: "{mode, select, agency {Client contact} other {Hiring manager}}" },
});

/** Reads a text that chooses by the workspace's mode, and passes none: the layer's mode must already be this workspace's. */
function ContactWord() {
  const { user } = useAuth();
  return user ? <span>{texts.text("test.contact")}</span> : null;
}

describe("AuthProvider and the workspace's mode", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(restoreSession).mockResolvedValue("token");
  });

  afterEach(() => setWorkspaceMode(null));

  it("sets the mode before its children draw, so the first draw already speaks the agency's words", async () => {
    vi.mocked(authApi.me).mockResolvedValue(aUser({ workspace: aWorkspace({ mode: "AGENCY" }) }));
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <AuthProvider>
            <ContactWord />
          </AuthProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Client contact")).toBeInTheDocument();
  });
});
