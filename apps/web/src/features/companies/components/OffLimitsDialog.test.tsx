import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../../components/ui";
import { companyDetail, companyRow } from "../../../test/fixtures/companyDirectory";
import * as directoryApi from "../api/companyDirectoryApi";
import type { CompanyDetail } from "../api/types";
import { OffLimitsDialog } from "./OffLimitsDialog";

vi.mock("../api/companyDirectoryApi", async (importOriginal) => ({
  ...(await importOriginal<typeof directoryApi>()),
  setOffLimits: vi.fn(),
}));

const inAGroup = companyDetail(companyRow({ groupName: "Meridian Holdings" }));

function openOn(detail: CompanyDetail) {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <OffLimitsDialog detail={detail} onClose={onClose} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return onClose;
}

describe("OffLimitsDialog", () => {
  beforeEach(() => {
    vi.mocked(directoryApi.setOffLimits).mockReset().mockResolvedValue(inAGroup);
  });

  it("covers the whole group unless told otherwise", async () => {
    const user = userEvent.setup();
    const onClose = openOn(inAGroup);

    await user.click(screen.getByRole("radio", { name: "While a search is live" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(directoryApi.setOffLimits).toHaveBeenCalledWith("c1", {
      mode: "WHILE_LIVE",
      until: null,
      coversGroup: true,
      reason: "",
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("asks for the date it runs until before saving", async () => {
    const user = userEvent.setup();
    openOn(inAGroup);

    await user.click(screen.getByRole("radio", { name: "Until a date" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Choose a date")).toBeInTheDocument();
    expect(directoryApi.setOffLimits).not.toHaveBeenCalled();
  });

  it("does not call a company free to source from while its group's term still covers it", () => {
    openOn(
      companyDetail(
        companyRow({
          groupName: "Meridian Holdings",
          offLimits: { until: "2099-06-30", endingSoon: false, groupCompanyName: "Meridian Energy" },
        }),
      ),
    );

    expect(screen.getByText(/through Meridian Energy in the same group/)).toBeInTheDocument();
    expect(screen.queryByText(/can source from/)).not.toBeInTheDocument();
  });

  it("offers no group to a company in none", async () => {
    const user = userEvent.setup();
    openOn(companyDetail(companyRow()));

    await user.click(screen.getByRole("radio", { name: "While a search is live" }));

    expect(screen.queryByRole("radio", { name: "Whole group" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(directoryApi.setOffLimits).toHaveBeenCalledWith("c1", expect.objectContaining({ coversGroup: false }));
  });
});
