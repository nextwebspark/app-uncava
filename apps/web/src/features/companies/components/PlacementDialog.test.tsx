import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../../components/ui";
import { ApiRequestError } from "../../../lib/apiClient";
import { companyDetail, companyPerson, companyRow } from "../../../test/fixtures/companyDirectory";
import * as poolApi from "../../candidates/api/poolApi";
import * as directoryApi from "../api/companyDirectoryApi";
import { PlacementDialog } from "./PlacementDialog";

vi.mock("../api/companyDirectoryApi", async (importOriginal) => ({
  ...(await importOriginal<typeof directoryApi>()),
  addPlacement: vi.fn(),
}));
vi.mock("../../candidates/api/poolApi", async (importOriginal) => ({
  ...(await importOriginal<typeof poolApi>()),
  listPool: vi.fn(),
  getPerson: vi.fn(),
}));

const company = companyRow();

function openDialog() {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <PlacementDialog company={company} people={[companyPerson()]} placement={null} onClose={onClose} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return onClose;
}

async function fillTerms(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Role"), "Group COO");
  fireEvent.change(screen.getByLabelText(/^Start date/), { target: { value: "2025-03-01" } });
}

describe("PlacementDialog", () => {
  beforeEach(() => {
    vi.mocked(directoryApi.addPlacement).mockReset().mockResolvedValue(companyDetail(company));
    vi.mocked(poolApi.listPool).mockReset().mockResolvedValue({ people: [] } as never);
    vi.mocked(poolApi.getPerson).mockReset().mockReturnValue(new Promise(() => {}));
  });

  it("offers who the company already lists, though the candidates search does not find them", async () => {
    const user = userEvent.setup();
    openDialog();

    await user.type(screen.getByRole("combobox", { name: "Person" }), "omar");
    await user.click(await screen.findByRole("option", { name: /Omar Rahman/ }));
    await fillTerms(user);
    await user.click(screen.getByRole("button", { name: "Add placement" }));

    await waitFor(() =>
      expect(directoryApi.addPlacement).toHaveBeenCalledWith("c1", expect.objectContaining({ personId: "p1" })),
    );
  });

  it("asks whether a name typed is the person already there, and takes either answer", async () => {
    vi.mocked(directoryApi.addPlacement).mockRejectedValueOnce(
      new ApiRequestError({
        status: 409,
        code: "CANDIDATE_POSSIBLE_DUPLICATE",
        detail: "Known",
        correlationId: "c-1",
        personIds: ["p1"],
      }),
    );
    const user = userEvent.setup();
    const onClose = openDialog();

    await user.type(screen.getByRole("combobox", { name: "Person" }), "Omar Rahman");
    await fillTerms(user);
    await user.click(screen.getByRole("button", { name: "Add placement" }));
    await user.click(await screen.findByRole("button", { name: /add a different person/ }));

    await waitFor(() =>
      expect(directoryApi.addPlacement).toHaveBeenLastCalledWith(
        "c1",
        expect.objectContaining({ personName: "Omar Rahman", addAsNewPerson: true, roleTitle: "Group COO" }),
      ),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
