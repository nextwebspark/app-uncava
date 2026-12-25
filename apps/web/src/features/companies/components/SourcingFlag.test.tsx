import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as directoryApi from "../api/companyDirectoryApi";
import { SourcingFlag } from "./SourcingFlag";

const signedIn = vi.hoisted(() => ({ roles: ["MEMBER"], mode: "AGENCY" }));
vi.mock("../../auth/AuthProvider", () => ({
  useAuth: () => ({ user: { id: "u1", workspace: { id: "w1", roles: signedIn.roles, mode: signedIn.mode } } }),
}));
vi.mock("../api/companyDirectoryApi", async (importOriginal) => ({
  ...(await importOriginal<typeof directoryApi>()),
  offLimitsCompanies: vi.fn(),
}));

const flagFor = (companyName: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SourcingFlag company={{ companyName, apolloAccountId: "a1" }} />
    </QueryClientProvider>,
  );

describe("SourcingFlag", () => {
  beforeEach(() => {
    signedIn.roles = ["MEMBER"];
    signedIn.mode = "AGENCY";
    vi.mocked(directoryApi.offLimitsCompanies).mockReset().mockResolvedValue([
      {
        companyId: "c1",
        companyName: "Meridian Energy",
        apolloAccountId: "a1",
        domain: null,
        offLimits: { until: "2027-06-30", endingSoon: false, groupCompanyName: null },
      },
    ]);
  });

  it("warns beside a company held off-limits, and says until when", async () => {
    flagFor("Meridian Energy Group");

    expect(await screen.findByText(/^Off-limits/)).toHaveAttribute("title", expect.stringContaining("2027"));
  });

  it("asks nothing for an in-house workspace, which has no such agreements", () => {
    signedIn.mode = "COMPANY";

    flagFor("Meridian Energy");

    expect(directoryApi.offLimitsCompanies).not.toHaveBeenCalled();
  });

  it("tells a client seat nothing of the agency's agreements", () => {
    signedIn.roles = ["CLIENT"];

    flagFor("Meridian Energy");

    expect(directoryApi.offLimitsCompanies).not.toHaveBeenCalled();
  });
});
