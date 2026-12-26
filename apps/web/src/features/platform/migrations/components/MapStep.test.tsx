import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError } from "../../../../lib/apiClient";
import * as migrationApi from "../api/migrationApi";
import type { MappingAnswer, MigrationMapping } from "../api/types";
import { mappingFixture, migration } from "../pages/migrationFixtures";
import { MapStep } from "./MapStep";

vi.mock("../api/migrationApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/migrationApi")>()),
  getMapping: vi.fn(),
  decideMapping: vi.fn(),
}));

const answer = (overrides: Partial<MappingAnswer>): MappingAnswer => ({
  target: null, targetDetail: null, matchedByEmail: false, left: false, decidedByName: "Noor Rahman",
  decidedAt: "2026-12-01T09:00:00Z", ...overrides,
});

const renderStep = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MapStep migration={migration()} />
    </QueryClientProvider>,
  );

describe("The Map step", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(migrationApi.getMapping).mockResolvedValue(mappingFixture());
  });

  it("counts what is left on each tab, and holds the dry run back until nothing is", async () => {
    renderStep();

    const tabs = await screen.findByRole("tablist", { name: "Mapping" });
    expect(within(tabs).getByRole("tab", { name: /Stages 2 to map/ })).toBeInTheDocument();
    expect(within(tabs).getByRole("tab", { name: /People 2/ })).toBeInTheDocument();
    expect(screen.getByText("Mapped 7 of 9 · 2 left")).toBeInTheDocument();
    const start = screen.getByRole("button", { name: "Start the dry run" });
    expect(start).toBeDisabled();
    expect(start.parentElement).toHaveAttribute("title", "Map every status and user first");
  });

  it("shows each source field with its samples and what it comes in as", async () => {
    renderStep();

    const table = await screen.findByRole("table", { name: "Fields" });
    expect(within(table).getByText("Field in Bullhorn")).toBeInTheDocument();
    expect(within(table).getByText("Energy · Utilities")).toBeInTheDocument();
    expect(within(table).getByLabelText("occupation")).toHaveValue("TITLE");
  });

  it("asks a reason only where the chosen status offers them, and saves each choice as it is made", async () => {
    vi.mocked(migrationApi.decideMapping).mockResolvedValue(answer({ target: "clientRejected",
      targetDetail: "technicalFit" }));
    renderStep();
    fireEvent.click(await screen.findByRole("tab", { name: /Stages/ }));

    const table = screen.getByRole("table", { name: "Stages" });
    expect(within(table).getByLabelText("Stage for Client Interview 2")).toHaveValue("");
    expect(within(table).queryByLabelText("Reason for Identified")).not.toBeInTheDocument();
    fireEvent.change(within(table).getByLabelText("Reason for Rejected - Client"), {
      target: { value: "technicalFit" },
    });

    await waitFor(() =>
      expect(migrationApi.decideMapping).toHaveBeenCalledWith("m12", {
        kind: "STATUS",
        sourceKey: "Rejected - Client",
        target: "clientRejected",
        targetDetail: "technicalFit",
      }),
    );
    expect(await screen.findByText("Mapped 8 of 9 · 1 left")).toBeInTheDocument();
  });

  it("matches a colleague by email, offers a former colleague or nobody, and shows a refusal on its row", async () => {
    vi.mocked(migrationApi.decideMapping).mockRejectedValue(
      new ApiRequestError({ code: "MIGRATION_MAPPING_INVALID", detail: "", status: 400, correlationId: "c" }),
    );
    renderStep();
    fireEvent.click(await screen.findByRole("tab", { name: /People/ }));

    const table = screen.getByRole("table", { name: "People" });
    expect(within(table).getByText("Matched by email")).toBeInTheDocument();
    expect(within(table).getByText("41,208 notes · 3,104 tasks")).toBeInTheDocument();
    fireEvent.change(within(table).getByLabelText("Leila Mansour in Uncava"), { target: { value: "UNNAMED|" } });

    await waitFor(() =>
      expect(migrationApi.decideMapping).toHaveBeenCalledWith("m12", {
        kind: "USER",
        sourceKey: "u2",
        target: "UNNAMED",
        targetDetail: null,
      }),
    );
    expect(await within(table).findByRole("alert")).toHaveTextContent("That is not a choice this workspace offers.");
  });

  it("shows a choice at once while it saves, rather than snapping back", async () => {
    vi.mocked(migrationApi.decideMapping).mockReturnValue(new Promise(() => {}));
    renderStep();
    fireEvent.click(await screen.findByRole("tab", { name: /People/ }));

    const select = within(screen.getByRole("table", { name: "People" })).getByLabelText("Leila Mansour in Uncava");
    fireEvent.change(select, { target: { value: "UNNAMED|" } });

    // The save never answers here: the select moves on the choice alone.
    await waitFor(() => expect(select).toHaveValue("UNNAMED|"));
  });

  it("saves choices one at a time, and an answer never undoes a later choice on its row or another's", async () => {
    const answers: ((saved: MappingAnswer) => void)[] = [];
    vi.mocked(migrationApi.decideMapping).mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
    renderStep();
    fireEvent.click(await screen.findByRole("tab", { name: /People/ }));
    const leila = screen.getByLabelText("Leila Mansour in Uncava");
    const yara = screen.getByLabelText("Yara Haddad in Uncava");

    fireEvent.change(leila, { target: { value: "UNNAMED|" } });
    fireEvent.change(leila, { target: { value: "MEMBER|user-omar" } });
    fireEvent.change(yara, { target: { value: "FORMER_COLLEAGUE|" } });
    await waitFor(() => expect(answers).toHaveLength(1));

    answers[0](answer({ target: "UNNAMED" }));
    await waitFor(() => expect(answers).toHaveLength(2));
    expect(leila).toHaveValue("MEMBER|user-omar");
    expect(yara).toHaveValue("FORMER_COLLEAGUE|");

    answers[1](answer({ target: "MEMBER", targetDetail: "user-omar" }));
    await waitFor(() => expect(answers).toHaveLength(3));
    answers[2](answer({ target: "FORMER_COLLEAGUE" }));
    await waitFor(() => expect(screen.queryByText("Matched by email")).not.toBeInTheDocument());
    expect(leila).toHaveValue("MEMBER|user-omar");
    expect(migrationApi.getMapping).toHaveBeenCalledTimes(1);
  });

  it("keeps a choice made while a refused one is being read back, and reads again after it", async () => {
    const reads: ((mapping: MigrationMapping) => void)[] = [];
    vi.mocked(migrationApi.getMapping)
      .mockResolvedValueOnce(mappingFixture())
      .mockImplementation(() => new Promise((resolve) => reads.push(resolve)));
    vi.mocked(migrationApi.decideMapping)
      .mockRejectedValueOnce(
        new ApiRequestError({ code: "MIGRATION_MAPPING_INVALID", detail: "", status: 400, correlationId: "c" }))
      .mockResolvedValue(answer({ target: "FORMER_COLLEAGUE" }));
    renderStep();
    fireEvent.click(await screen.findByRole("tab", { name: /People/ }));
    const yara = screen.getByLabelText("Yara Haddad in Uncava");

    fireEvent.change(screen.getByLabelText("Leila Mansour in Uncava"), { target: { value: "UNNAMED|" } });
    await waitFor(() => expect(reads).toHaveLength(1));
    fireEvent.change(yara, { target: { value: "FORMER_COLLEAGUE|" } });
    await waitFor(() => expect(yara).toHaveValue("FORMER_COLLEAGUE|"));
    reads[0](mappingFixture());

    await waitFor(() => expect(reads).toHaveLength(2));
    expect(yara).toHaveValue("FORMER_COLLEAGUE|");
  });

  it("asks again where the held answer is one the workspace no longer offers", async () => {
    vi.mocked(migrationApi.getMapping).mockResolvedValue(mappingFixture({
      memberOptions: [{ userId: "user-omar", name: "Omar Said" }],
      tagOptions: ["Passive"],
    }));
    renderStep();
    fireEvent.click(await screen.findByRole("tab", { name: /People/ }));

    expect(screen.getByLabelText("Yara Haddad in Uncava")).toHaveValue("");
    expect(screen.getByLabelText("Yara Haddad in Uncava")).toHaveDisplayValue("Choose…");
    fireEvent.click(screen.getByRole("tab", { name: /Tags/ }));
    expect(screen.getByLabelText("Tag for Board ready")).toHaveDisplayValue("Choose…");
  });

  it("puts a source tag onto one of the workspace's, a new one, or none", async () => {
    renderStep();
    fireEvent.click(await screen.findByRole("tab", { name: /Tags/ }));

    const table = screen.getByRole("table", { name: "Tags" });
    expect(within(table).getByLabelText("Tag for Board ready")).toHaveValue("EXISTING|Board ready");
    expect(within(table).getByLabelText("Tag for 2019 energy list")).toHaveValue("SKIP|");
  });
});
