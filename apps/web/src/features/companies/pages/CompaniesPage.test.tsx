import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../../components/ui";
import { companyDetail, companyPerson, companyRow } from "../../../test/fixtures/companyDirectory";
import * as clientsApi from "../../clients/api/clientsApi";
import * as companiesApi from "../../strategy/api/companiesApi";
import * as workspaceApi from "../../workspace/api/workspaceApi";
import type { Member } from "../../workspace/api/types";
import { pickStatus } from "../../../test/pickStatus";
import * as directoryApi from "../api/companyDirectoryApi";
import { CompaniesPage } from "./CompaniesPage";

vi.mock("../../auth/AuthProvider", () => ({
  useAuth: () => ({
    user: { id: "u1", fullName: "Lena Haddad", workspace: { id: "w1", roles: ["ADMIN"], mode: "AGENCY" } },
  }),
}));
vi.mock("../api/companyDirectoryApi", async (importOriginal) => ({
  ...(await importOriginal<typeof directoryApi>()),
  companies: vi.fn(),
  companyPeople: vi.fn(),
  companyDetail: vi.fn(),
  companyActivity: vi.fn(),
  addCompany: vi.fn(),
  editCompany: vi.fn(),
  changeCompanyStatus: vi.fn(),
  setCompanyOwner: vi.fn(),
}));
vi.mock("../../clients/api/clientsApi", async (importOriginal) => ({
  ...(await importOriginal<typeof clientsApi>()),
  clients: vi.fn(),
  client: vi.fn(),
}));
vi.mock("../../strategy/api/companiesApi", async (importOriginal) => ({
  ...(await importOriginal<typeof companiesApi>()),
  searchCompanies: vi.fn(),
}));
vi.mock("../../workspace/api/workspaceApi", async (importOriginal) => ({
  ...(await importOriginal<typeof workspaceApi>()),
  members: vi.fn(),
}));

vi.mock("../../notes/components/NoteEditor", () => ({
  NoteEditor: ({ value, onChange, ariaLabel }: { value: string; onChange: (body: string) => void; ariaLabel: string }) => (
    <textarea aria-label={ariaLabel} value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));

const gulf = companyRow();
const meridian = companyRow({
  id: "c2",
  name: "Meridian Energy",
  relationship: "ACTIVE_CLIENT",
  owner: { userId: "u2", name: "Sam Okafor", avatarUrl: null },
  offLimits: { until: null, endingSoon: false, groupCompanyName: null },
});

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

function open(at = "/companies") {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <ToastProvider>
          <CompaniesPage />
          <Address />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const grid = () => screen.findByRole("table", { name: "Companies" });

describe("CompaniesPage", () => {
  beforeEach(() => {
    vi.mocked(directoryApi.companies).mockReset().mockResolvedValue([gulf, meridian]);
    vi.mocked(directoryApi.companyPeople).mockReset().mockResolvedValue([companyPerson()]);
    vi.mocked(directoryApi.companyDetail).mockReset().mockResolvedValue(companyDetail(gulf));
    vi.mocked(directoryApi.companyActivity).mockReset().mockResolvedValue([]);
    vi.mocked(directoryApi.addCompany).mockReset();
    vi.mocked(directoryApi.editCompany).mockReset();
    vi.mocked(directoryApi.changeCompanyStatus).mockReset();
    vi.mocked(directoryApi.setCompanyOwner).mockReset();
    vi.mocked(clientsApi.clients).mockReset().mockResolvedValue([]);
    vi.mocked(clientsApi.client).mockReset().mockResolvedValue({
      id: "c1",
      name: "Gulf Marine Holding",
      apolloAccountId: null,
      sector: null,
      hqCountry: null,
      hqCity: null,
      logoUrl: null,
      domain: null,
      offLimitsNote: null,
      notes: null,
      notesFormat: "plain",
      persona: { summary: null, sectors: [], competitors: [], geographies: [], notes: null },
      activeMandates: 0,
      deliveredMandates: 0,
      representatives: [],
      mandates: [],
    });
    vi.mocked(companiesApi.searchCompanies).mockReset().mockResolvedValue({ companies: [] });
    vi.mocked(workspaceApi.members).mockReset().mockResolvedValue([]);
  });

  it("lists what the workspace holds, its live clients first", async () => {
    open();

    const listed = await grid();
    expect(within(listed).getAllByText(/^(Meridian Energy|Gulf Marine Holding)$/).map((name) => name.textContent)).toEqual([
      "Meridian Energy",
      "Gulf Marine Holding",
    ]);
    expect(within(listed).getByText("Live mandate")).toBeInTheDocument();
  });

  it("narrows to a view and keeps it in the address", async () => {
    const user = userEvent.setup();
    open();
    await grid();

    const [rail] = screen.getAllByRole("navigation", { name: "Company views" });
    await user.click(within(rail).getByRole("button", { name: /^Active clients\s*1$/ }));

    await waitFor(async () => expect(within(await grid()).queryByText("Gulf Marine Holding")).not.toBeInTheDocument());
    expect(within(await grid()).getByText("Meridian Energy")).toBeInTheDocument();
    expect(screen.getByTestId("address")).toHaveTextContent("view=active");
  });

  it("lists the people at the companies in view", async () => {
    const user = userEvent.setup();
    open();
    await grid();

    await user.click(screen.getByRole("radio", { name: "People" }));

    expect((await screen.findAllByText("Omar Rahman")).length).toBeGreaterThan(0);
    expect(screen.getByTestId("address")).toHaveTextContent("show=people");
  });

  it("offers a company nothing matched, already typed", async () => {
    const user = userEvent.setup();
    open();
    await grid();

    await user.type(screen.getByRole("searchbox", { name: "Search companies" }), "Northwind");
    const nothing = (await screen.findAllByText("No company matches “Northwind”"))[0];
    expect(nothing).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Add this company" })[0]);

    expect(await screen.findByPlaceholderText("Search by name or website")).toHaveValue("Northwind");
  });

  it("adds a company typed by hand as a prospect of whoever adds it", async () => {
    vi.mocked(directoryApi.addCompany).mockResolvedValue(companyDetail(companyRow({ id: "c9", name: "Northwind" })));
    const user = userEvent.setup();
    open();
    await grid();

    await user.click(screen.getByRole("button", { name: "Add company" }));
    await user.type(await screen.findByPlaceholderText("Search by name or website"), "Northwind");
    await user.click(await screen.findByRole("button", { name: "Add “Northwind” by hand" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add company" }));

    await waitFor(() =>
      expect(directoryApi.addCompany).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Northwind", relationship: "PROSPECT", ownerUserId: "u1" }),
      ),
    );
    await waitFor(() => expect(screen.getByTestId("address")).toHaveTextContent("company=c9"));
  });

  it("adds a company picked after a website nobody can now see was typed wrong", async () => {
    vi.mocked(companiesApi.searchCompanies).mockResolvedValue({
      companies: [
        {
          apolloAccountId: "a7",
          companyName: "Northwind Trading",
          industry: "Retail",
          companyCity: "Dubai",
          companyCountry: "United Arab Emirates",
          numEmployees: 900,
          logoUrl: null,
          website: null,
        },
      ],
    });
    vi.mocked(directoryApi.addCompany).mockResolvedValue(companyDetail(companyRow({ id: "c9", name: "Northwind Trading" })));
    const user = userEvent.setup();
    open();
    await grid();

    await user.click(screen.getByRole("button", { name: "Add company" }));
    await user.type(await screen.findByPlaceholderText("Search by name or website"), "Northwind");
    await user.click(await screen.findByRole("button", { name: "Add “Northwind” by hand" }));
    await user.click(within(screen.getByRole("dialog")).getByText("Company"));
    expect(screen.getByRole("textbox", { name: "Company" })).toHaveValue("Northwind");
    await user.type(screen.getByLabelText(/^Website/), "not a website");
    await user.click(screen.getByRole("button", { name: "Search instead" }));
    await user.click(await screen.findByRole("button", { name: /^Northwind Trading/ }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add company" }));

    await waitFor(() =>
      expect(directoryApi.addCompany).toHaveBeenCalledWith(expect.objectContaining({ apolloAccountId: "a7" })),
    );
  });

  it("keeps a half-written note through another tab and a person opened over the company", async () => {
    const user = userEvent.setup();
    open("/companies?company=c1&tab=notes");

    await user.type(await screen.findByRole("textbox", { name: "Company notes" }), "Prefers a call");
    await user.click(screen.getByRole("tab", { name: /People/ }));
    await user.click(await screen.findByRole("button", { name: /Omar Rahman.*Group CEO/ }));
    await waitFor(() => expect(screen.getByTestId("address")).toHaveTextContent("person=p1"));
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("tab", { name: "Notes" }));

    expect(await screen.findByRole("textbox", { name: "Company notes" })).toHaveValue("Prefers a call");
  });

  it("says who was known at an archived company, only once it is opened", async () => {
    const closed = companyRow({ id: "c3", name: "Old Harbour", archivedAt: "2026-01-02T00:00:00Z" });
    vi.mocked(directoryApi.companies).mockResolvedValue([gulf, closed]);
    vi.mocked(directoryApi.companyPeople).mockResolvedValue([
      companyPerson({ companyId: "c3", personId: "p3", fullName: "Huda Saleh" }),
    ]);
    vi.mocked(directoryApi.companyDetail).mockResolvedValue(companyDetail(closed));
    open("/companies?show=people");
    expect(await screen.findByText("Nobody mapped here yet")).toBeInTheDocument();
    cleanup();

    open("/companies?company=c3&tab=people");
    expect(await screen.findByRole("button", { name: /Huda Saleh/ })).toBeInTheDocument();
  });

  it("offers to change a placement only to somebody who may see its title", async () => {
    const placement = {
      id: "pl1",
      personId: "p1",
      personName: "Omar Rahman",
      roleTitle: null,
      startDate: "2026-03-01",
      guaranteeMonths: 12,
      guaranteeUntil: "2027-03-01",
      projectId: "pr1",
    };
    vi.mocked(directoryApi.companyDetail).mockResolvedValue(
      companyDetail(gulf, {
        placements: [placement, { ...placement, id: "pl2", personName: "Huda Saleh", roleTitle: "Group COO" }],
      }),
    );
    open("/companies?company=c1&tab=positions");

    expect(await screen.findByRole("button", { name: "Huda Saleh placement options" })).toBeInTheDocument();
    expect(screen.getByText("Omar Rahman")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Omar Rahman placement options" })).not.toBeInTheDocument();
  });

  it("opens a company in its drawer from the address", async () => {
    open("/companies?company=c1");

    const drawer = await screen.findByRole("dialog", { name: "Gulf Marine Holding" });
    expect(await within(drawer).findByText("You can pitch for work here, and source from it too.")).toBeInTheDocument();
    expect(within(drawer).getByRole("tab", { name: /People/ })).toBeInTheDocument();
  });

  it("changes a status from the list, and Undo puts back the date it was a client since", async () => {
    const client = companyRow({ id: "c2", name: "Meridian Energy", relationship: "ACTIVE_CLIENT", clientSince: "2024-02-01" });
    const lapsed = { ...client, relationship: "PROSPECT" as const, clientSince: null };
    vi.mocked(directoryApi.companies).mockResolvedValueOnce([gulf, client]).mockResolvedValue([gulf, lapsed]);
    vi.mocked(directoryApi.changeCompanyStatus).mockResolvedValue(companyDetail(lapsed));
    const user = userEvent.setup();
    open("/companies?view=active");
    await grid();

    await pickStatus(/^Status of Meridian Energy: Active client$/, "Prospect");

    expect(directoryApi.changeCompanyStatus).toHaveBeenCalledWith("c2", { relationship: "PROSPECT", clientSince: undefined });
    expect(await screen.findByText("Meridian Energy is now a prospect")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Status of Meridian Energy/ })).not.toBeInTheDocument();
    expect(screen.getByTestId("address")).not.toHaveTextContent("company=");

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(directoryApi.changeCompanyStatus).toHaveBeenLastCalledWith("c2", {
      relationship: "ACTIVE_CLIENT",
      clientSince: "2024-02-01",
    });
  });

  it("changes the status and the owner from the open company, as a person's panel does", async () => {
    vi.mocked(workspaceApi.members).mockResolvedValue([
      { userId: "u1", fullName: "Lena Haddad", roles: ["ADMIN"] },
      { userId: "u2", fullName: "Sam Okafor", roles: ["MEMBER"] },
    ] as Member[]);
    const sams = companyRow({ owner: { userId: "u2", name: "Sam Okafor", avatarUrl: null } });
    vi.mocked(directoryApi.changeCompanyStatus).mockResolvedValue(companyDetail({ ...gulf, relationship: "PAST_CLIENT" }));
    vi.mocked(directoryApi.setCompanyOwner).mockResolvedValue(companyDetail(sams));
    open("/companies?company=c1");
    const drawer = await screen.findByRole("dialog", { name: "Gulf Marine Holding" });

    await within(drawer).findByRole("button", { name: "Owner: Lena Haddad (you)" });
    await pickStatus(/^Owner:/, "Sam Okafor", drawer);
    expect(directoryApi.setCompanyOwner).toHaveBeenCalledWith("c1", "u2");
    await pickStatus(/^Status:/, "Past client", drawer);
    expect(directoryApi.changeCompanyStatus).toHaveBeenCalledWith("c1", expect.objectContaining({ relationship: "PAST_CLIENT" }));
  });

  it("opens the details for editing from the row's menu, and saves them without the status its form was opened with", async () => {
    vi.mocked(directoryApi.companyDetail).mockResolvedValue(companyDetail(gulf));
    vi.mocked(directoryApi.changeCompanyStatus).mockImplementation(async () => {
      const active = companyDetail({ ...gulf, relationship: "ACTIVE_CLIENT" });
      vi.mocked(directoryApi.companyDetail).mockResolvedValue(active);
      return active;
    });
    vi.mocked(directoryApi.editCompany).mockResolvedValue(companyDetail({ ...gulf, name: "Gulf Marine Group" }));
    const user = userEvent.setup();
    open();
    await grid();

    await user.click(screen.getByRole("button", { name: "Gulf Marine Holding options" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit company" }));
    const drawer = await screen.findByRole("dialog", { name: "Gulf Marine Holding" });
    const name = await within(drawer).findByRole("textbox", { name: "Name" });
    await user.clear(name);
    await user.type(name, "Gulf Marine Group");
    await user.click(within(drawer).getByRole("tab", { name: "Notes" }));
    await pickStatus(/^Status:/, "Active client", drawer);
    await within(drawer).findByRole("button", { name: "Status: Active client" });
    await user.click(within(drawer).getByRole("tab", { name: "Overview" }));
    await user.click(within(drawer).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(directoryApi.editCompany).toHaveBeenCalledWith(
        "c1",
        expect.objectContaining({ name: "Gulf Marine Group", relationship: "ACTIVE_CLIENT" }),
      ),
    );
    await waitFor(() => expect(screen.getByTestId("address")).not.toHaveTextContent("edit="));
  });

  it("edits since when a client was one, where the panel says it", async () => {
    const client = companyRow({ relationship: "ACTIVE_CLIENT", clientSince: "2024-02-01" });
    vi.mocked(directoryApi.companyDetail).mockResolvedValue(companyDetail(client));
    vi.mocked(directoryApi.editCompany).mockResolvedValue(companyDetail(client));
    const user = userEvent.setup();
    open("/companies?company=c1");
    const drawer = await screen.findByRole("dialog", { name: "Gulf Marine Holding" });

    await user.click(await within(drawer).findByRole("button", { name: "Edit client since" }));
    fireEvent.change(within(drawer).getByLabelText(/^Client since/), { target: { value: "2023-05-01" } });
    await user.click(within(drawer).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(directoryApi.editCompany).toHaveBeenCalledWith("c1", expect.objectContaining({ clientSince: "2023-05-01" })),
    );
  });

  it("offers nothing to change on an archived company", async () => {
    const closed = companyRow({ archivedAt: "2026-01-02T00:00:00Z" });
    vi.mocked(directoryApi.companies).mockResolvedValue([closed]);
    vi.mocked(directoryApi.companyDetail).mockResolvedValue(companyDetail(closed));
    open("/companies?view=archived&company=c1&edit=details");

    const drawer = await screen.findByRole("dialog", { name: "Gulf Marine Holding" });
    expect(await within(drawer).findByText("Owned by", { exact: false })).toBeInTheDocument();
    expect(within(drawer).queryByRole("button", { name: /^(Status|Owner)/ })).not.toBeInTheDocument();
    expect(within(drawer).queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Status of/ })).not.toBeInTheDocument();
  });

  it("says the companies could not be read rather than that there are none", async () => {
    vi.mocked(directoryApi.companies).mockRejectedValue(new Error("503"));
    const user = userEvent.setup();
    open();

    expect(await screen.findByText("Couldn't load your companies")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add company" })).not.toBeInTheDocument();
    expect(screen.queryByText("No companies yet")).not.toBeInTheDocument();

    vi.mocked(directoryApi.companies).mockResolvedValue([gulf]);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(within(await grid()).getByText("Gulf Marine Holding")).toBeInTheDocument();
  });

  it("starts a new workspace off with adding one", async () => {
    vi.mocked(directoryApi.companies).mockResolvedValue([]);
    vi.mocked(directoryApi.companyPeople).mockResolvedValue([]);
    open();

    expect(await screen.findByText("No companies yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add company" })).toBeInTheDocument();
  });
});
