import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as companiesApi from "../../strategy/api/companiesApi";
import type { CompanySuggestion } from "../../strategy/api/types";
import { CompanyPicker } from "./CompanyPicker";

vi.mock("../../../lib/countries", () => import("../../../test/countries"));

vi.mock("../../strategy/api/companiesApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../strategy/api/companiesApi")>()),
  searchCompanies: vi.fn(),
}));

const MERIDIAN: CompanySuggestion = {
  apolloAccountId: "apollo-1",
  companyName: "Meridian Energy Group",
  industry: "oil & energy",
  companyCity: "Abu Dhabi",
  companyCountry: "United Arab Emirates",
  website: "https://meridian.ae",
  logoUrl: "https://logos.example/meridian.png",
  numEmployees: 4200,
};

describe("CompanyPicker", () => {
  const renderPicker = (props: Partial<Parameters<typeof CompanyPicker>[0]> = {}) => {
    const onPick = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CompanyPicker pick={null} onPick={onPick} {...props} />
      </QueryClientProvider>,
    );
    return onPick;
  };

  beforeEach(() => {
    vi.mocked(companiesApi.searchCompanies).mockResolvedValue({ companies: [MERIDIAN] });
  });

  it("asks the universe nothing until the query is long enough", async () => {
    const user = userEvent.setup();
    renderPicker();

    await user.type(screen.getByPlaceholderText("Search company database…"), "M");

    expect(
      screen.getByText("Type at least 2 characters to search the company database."),
    ).toBeInTheDocument();
    expect(companiesApi.searchCompanies).not.toHaveBeenCalled();
  });

  // Strategy caches the `{ companies }` page under COMPANY_SEARCH_KEY and this picker the bare list: a
  // shared key once handed the picker a page it then tried to map over.
  it("does not read the page Strategy's search cached for the same query", async () => {
    const user = userEvent.setup();
    // The app's 30s staleTime (main.tsx) is what serves the cached entry without a refetch.
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
    queryClient.setQueryData(companiesApi.COMPANY_SEARCH_KEY("Meridian"), { companies: [] });
    render(
      <QueryClientProvider client={queryClient}>
        <CompanyPicker pick={null} onPick={vi.fn()} />
      </QueryClientProvider>,
    );

    await user.type(screen.getByPlaceholderText("Search company database…"), "Meridian");

    expect(await screen.findByText("Meridian Energy Group")).toBeInTheDocument();
  });

  it("shows the mark, the name, the location and the industry on a suggestion", async () => {
    const user = userEvent.setup();
    const onPick = renderPicker();

    await user.type(screen.getByPlaceholderText("Search company database…"), "Meridian");

    expect(await screen.findByText("Meridian Energy Group")).toBeInTheDocument();
    expect(screen.getByText("Abu Dhabi, United Arab Emirates")).toBeInTheDocument();
    expect(screen.getByText("oil & energy")).toBeInTheDocument();
    expect(screen.getByRole("presentation", { hidden: true })).toHaveAttribute(
      "src",
      MERIDIAN.logoUrl,
    );

    await user.click(screen.getByText("Meridian Energy Group"));

    expect(onPick).toHaveBeenCalledWith({ source: "universe", company: MERIDIAN });
  });

  // A refused read is not an empty universe: "no company found" over a failure is what sends a user to
  // the escape hatch to file a duplicate of a company Apollo is holding.
  it("says it could not reach the database rather than that nothing matched", async () => {
    vi.mocked(companiesApi.searchCompanies).mockRejectedValue(new Error("500"));
    const user = userEvent.setup();
    renderPicker();

    await user.type(screen.getByPlaceholderText("Search company database…"), "Meridian");

    expect(
      await screen.findByText("Couldn't reach the company database. Try again."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No company found/)).not.toBeInTheDocument();
  });

  // The query is disabled for the first 250ms of every search, which is not the same as a search that
  // came back empty — inferring one from the other rendered `No company found for “”.` on every keystroke.
  it("claims nothing matched only once the search has settled", async () => {
    const user = userEvent.setup();
    renderPicker();

    await user.type(screen.getByPlaceholderText("Search company database…"), "Meridian");

    expect(screen.queryByText(/No company found/)).not.toBeInTheDocument();
  });

  it("marks the input when the caller refuses an empty pick", () => {
    renderPicker({ error: "Pick the client's company, or add it as a new one" });

    expect(screen.getByPlaceholderText("Search company database…")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(
      screen.getByText("Pick the client's company, or add it as a new one"),
    ).toBeInTheDocument();
  });

  it("takes a company the market does not carry through the escape hatch", async () => {
    const user = userEvent.setup();
    const onPick = renderPicker();

    await user.type(screen.getByPlaceholderText("Search company database…"), "Northwind");
    await user.click(await screen.findByText(/None of these/));

    expect(onPick).toHaveBeenCalledWith({
      source: "custom",
      name: "Northwind",
      domain: "",
      hqCountry: "",
    });
  });
});
