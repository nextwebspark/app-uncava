import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../../../components/ui";
import { ApiRequestError } from "../../../../lib/apiClient";
import type { PlatformAction } from "../../../auth/api/types";
import * as wordingApi from "../api/wordingApi";
import type { WordingEntry } from "../api/types";
import WordingPage from "./WordingPage";

vi.mock("../api/wordingApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/wordingApi")>()),
  listEntries: vi.fn(),
  getHistory: vi.fn(),
  saveDraft: vi.fn(),
  discardDraft: vi.fn(),
  listReleases: vi.fn(),
  getRelease: vi.fn(),
  publish: vi.fn(),
  putLive: vi.fn(),
}));

const held = vi.hoisted(() => ({ actions: [] as string[] }));
vi.mock("../../../auth/AuthProvider", () => ({
  useAuth: () => ({ user: { platformActions: held.actions } }),
}));

const entry = (overrides: Partial<WordingEntry> = {}): WordingEntry => ({
  key: "positions.archive.archivedToast",
  page: "Positions",
  area: "Archive",
  kind: "toast",
  surface: "SCREENS",
  shippedText: "{name} archived. It stays in Reports.",
  liveText: null,
  servedText: "{name} archived. It stays in Reports.",
  status: "SHIPPED",
  placeholders: ["name"],
  maxLength: 200,
  draft: null,
  lastChangedVersion: null,
  lastChangedBy: null,
  lastChangedAt: null,
  ...overrides,
});

const drafted = entry({
  key: "clients.list.emptyBody",
  page: "Clients",
  area: "List",
  kind: "empty-state",
  shippedText: "No {units} yet.",
  servedText: "No {units} yet.",
  placeholders: ["units"],
  draft: { text: "No {units} here yet.", note: "Softer", updatedBy: "Noor Rahman", updatedAt: "2026-12-05T10:00:00Z", outdated: false, mine: false },
});

const renderPage = (tab: "texts" | "releases" = "texts", actions: PlatformAction[] = ["WORDING_MANAGE", "WORDING_PUBLISH"], beside?: ReactNode) => {
  held.actions = actions;
  return render(
    <MemoryRouter initialEntries={["/", tab === "texts" ? "/platform/wording" : "/platform/wording/releases"]}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          {beside}
          <Routes>
            <Route path="/platform/wording" element={<WordingPage tab="texts" />} />
            <Route path="/platform/wording/releases" element={<WordingPage tab="releases" />} />
          </Routes>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
};

const ARCHIVED = "Archive";
const grid = () => within(screen.getByRole("table", { name: "Wording" }));

beforeEach(() => {
  localStorage.clear();
  vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 1, entries: [entry(), drafted] });
  vi.mocked(wordingApi.getHistory).mockResolvedValue([]);
  vi.mocked(wordingApi.listReleases).mockResolvedValue([
    { version: 14, note: "Warmer empty states", changeCount: 1, publishedBy: "Noor Rahman", publishedAt: "2026-12-02T10:00:00Z", live: true },
    { version: 1, note: "The shipped wording", changeCount: 0, publishedBy: null, publishedAt: "2026-10-01T10:00:00Z", live: false },
  ]);
  vi.mocked(wordingApi.getRelease).mockResolvedValue({
    version: 14,
    note: "Warmer empty states",
    publishedBy: "Noor Rahman",
    publishedAt: "2026-12-02T10:00:00Z",
    live: true,
    changes: [{ key: "clients.list.emptyBody", from: "No {units} yet.", to: "No {units} here yet.", writtenBy: "Dana Aboud" }],
  });
});

describe("WordingPage", () => {
  it("lists every text with its status, and counts the drafts to publish", async () => {
    renderPage();

    expect(await screen.findByRole("button", { name: "Review and approve 1" })).toBeInTheDocument();
    expect(grid().getByText("Positions")).toBeInTheDocument();
    expect(grid().getByText("Draft: No {units} here yet.")).toBeInTheDocument();
    expect(grid().getByText("Shipped")).toBeInTheDocument();
  });

  it("filters by a column, and says what a search that finds nothing can't reword", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("button", { name: "Review and approve 1" });

    await user.click(screen.getByRole("button", { name: "Status column menu" }));
    await user.click(await screen.findByRole("checkbox", { name: "To approve" }));
    expect(grid().queryByText(ARCHIVED)).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "To approve" }));
    await user.type(screen.getByRole("searchbox", { name: "Search wording" }), "nothing like this");
    expect(await screen.findByText(/No text here says that\. Buttons, tabs/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show all texts" }));
    expect(grid().getByText(ARCHIVED)).toBeInTheDocument();
  });

  it("sorts by any column, and puts the best match first while searching", async () => {
    const user = userEvent.setup();
    const near = entry({ key: "a.near", page: "Assistant", placeholders: [], shippedText: "It stays archived in Reports", servedText: "It stays archived in Reports" });
    vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 1, entries: [near, entry()] });
    renderPage();
    const pages = () => grid().getAllByRole("button", { name: /^Edit / }).map((button) => button.getAttribute("aria-label"));
    await waitFor(() => expect(pages()).toEqual(["Edit Assistant, Archive", "Edit Positions, Archive"]));

    await user.click(screen.getByRole("button", { name: "Page column menu" }));
    await user.click(await screen.findByRole("button", { name: /Sort descending/ }));
    expect(pages()).toEqual(["Edit Positions, Archive", "Edit Assistant, Archive"]);
    await user.click(screen.getByRole("button", { name: "Page column menu" }));
    await user.click(await screen.findByRole("button", { name: /Sort ascending/ }));

    // Only the second says the phrase; the first merely holds its words, and its page sorts first.
    await user.type(screen.getByRole("searchbox", { name: "Search wording" }), "archived. it stays");
    expect(pages()).toEqual(["Edit Positions, Archive", "Edit Assistant, Archive"]);
  });

  it("finds a text pasted as a reader saw it, and opens it on Enter", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("button", { name: "Review and approve 1" });

    await user.click(screen.getByRole("searchbox", { name: "Search wording" }));
    await user.paste("VP Finance, EMEA archived. It stays in Reports.");
    expect(grid().getByText(ARCHIVED)).toBeInTheDocument();
    expect(grid().queryByText(/Draft:/)).not.toBeInTheDocument();
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("dialog", { name: "Positions, Archive" })).toBeInTheDocument();
  });

  it("says when nothing says it, and offers the closest", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("button", { name: "Review and approve 1" });
    await user.type(screen.getByRole("searchbox", { name: "Search wording" }), "archved");

    expect(screen.getByText(/these are the closest/)).toBeInTheDocument();
    expect(grid().getByText(ARCHIVED)).toBeInTheDocument();
  });

  it("says a filter is hiding the matches, and keeps the search when it is cleared", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("button", { name: "Review and approve 1" });
    await user.click(screen.getByRole("button", { name: "Page column menu" }));
    await user.click(await screen.findByRole("checkbox", { name: "Clients" }));
    await user.type(screen.getByRole("searchbox", { name: "Search wording" }), "archived");

    expect(screen.getByText("Nothing matches with these filters. Clearing them shows 1 text.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(grid().getByText(ARCHIVED)).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search wording" })).toHaveValue("archived");
  });

  it("asks before dropping what was typed, and closes at once when nothing was", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));
    await user.type(await screen.findByRole("textbox", { name: "Your wording" }), " Fine.");
    await user.click(screen.getByRole("button", { name: "Close" }));

    await user.click(await screen.findByRole("button", { name: "Keep editing" }));
    expect(screen.getByRole("textbox", { name: "Your wording" })).toHaveValue("{name} archived. It stays in Reports. Fine.");
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));
    expect(screen.queryByRole("textbox", { name: "Your wording" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit Positions, Archive" }));
    await user.click(await screen.findByRole("button", { name: "Close" }));
    expect(screen.queryByRole("textbox", { name: "Your wording" })).not.toBeInTheDocument();
  });

  it("inserts a word in braces where the cursor stands", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));
    const field = await screen.findByRole("textbox", { name: "Your wording" });
    await user.clear(field);
    await user.type(field, "Position is archived.", { initialSelectionStart: 0 });
    await user.type(field, " ", { initialSelectionStart: 8, initialSelectionEnd: 9 });
    await user.click(screen.getByRole("button", { name: "{name}" }));

    expect(field).toHaveValue("Position {name} is archived.");
    expect(field).toHaveFocus();
  });

  it("names the other places that say the same, and opens one", async () => {
    const user = userEvent.setup();
    const twin = entry({ key: "positions.drawer.archivedToast", area: "Position drawer" });
    vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 1, entries: [entry(), twin] });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));
    await user.click(await screen.findByRole("button", { name: "Positions › Position drawer" }));

    expect(await screen.findByRole("dialog", { name: "Positions, Position drawer" })).toBeInTheDocument();
  });

  it("holds Save for approval while a placeholder is missing, then saves the edit", async () => {
    const user = userEvent.setup();
    vi.mocked(wordingApi.saveDraft).mockResolvedValue(entry());
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));

    const field = await screen.findByRole("textbox", { name: "Your wording" });
    await user.clear(field);
    await user.type(field, "This position is archived.");
    expect(screen.getByText(/Keep \{name\} exactly as written/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save for approval" })).toBeDisabled();

    await user.clear(field);
    await user.type(field, "{{name} is archived.");
    await user.click(screen.getByRole("button", { name: "Save for approval" }));
    await waitFor(() => expect(wordingApi.saveDraft).toHaveBeenCalledWith("positions.archive.archivedToast", "{name} is archived.", ""));
  });

  it("previews an email's text with the reader's details filled in", async () => {
    const user = userEvent.setup();
    const verification = "Hi {firstName} — confirm this address to carry on setting up your Uncava account.";
    vi.mocked(wordingApi.listEntries).mockResolvedValue({
      liveVersion: 14,
      otherApprovers: 1,
      entries: [
        entry({
          key: "emails.verification.body",
          page: "Emails",
          area: "Email confirmation",
          kind: "email",
          surface: "EMAILS",
          shippedText: verification,
          servedText: verification,
          placeholders: ["firstName"],
          maxLength: 1500,
        }),
      ],
    });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Emails, Email confirmation" }));

    expect(await screen.findByText("Hi Amara — confirm this address to carry on setting up your Uncava account."))
      .toBeInTheDocument();
    expect(screen.getByRole("button", { name: "{firstName}" })).toHaveAttribute("title", "Reader's first name");
  });

  it("lets an outdated draft be saved again as it is, and a set-aside edit be reset to the shipped text", async () => {
    const user = userEvent.setup();
    vi.mocked(wordingApi.listEntries).mockResolvedValue({
      liveVersion: 14,
      otherApprovers: 1,
      entries: [
        { ...drafted, draft: { ...drafted.draft!, outdated: true } },
        entry({ status: "EDIT_SET_ASIDE", liveText: "Archived.", servedText: "{name} archived. It stays in Reports." }),
      ],
    });
    vi.mocked(wordingApi.saveDraft).mockResolvedValue(entry());
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Edit Clients, List" }));
    expect(await screen.findByText(/written against an older shipped text/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save for approval" }));
    await waitFor(() => expect(wordingApi.saveDraft).toHaveBeenCalledWith("clients.list.emptyBody", "No {units} here yet.", "Softer"));

    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));
    await user.click(await screen.findByRole("button", { name: "Save for approval" }));
    await waitFor(() => expect(wordingApi.saveDraft).toHaveBeenCalledWith("positions.archive.archivedToast", null, ""));
  });

  it("holds Save for approval for the text that serves now, but not for re-checking an edit the shipped text moved under", async () => {
    const user = userEvent.setup();
    vi.mocked(wordingApi.listEntries).mockResolvedValue({
      liveVersion: 14,
      otherApprovers: 1,
      entries: [
        entry({ status: "EDITED", liveText: "{name} is archived.", servedText: "{name} is archived." }),
        entry({
          key: "positions.list.emptyBody",
          area: "List",
          placeholders: [],
          shippedText: "Nothing here.",
          status: "SHIPPED_TEXT_CHANGED",
          liveText: "Nothing yet.",
          servedText: "Nothing yet.",
        }),
      ],
    });
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));
    expect(await screen.findByRole("button", { name: "Save for approval" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(await screen.findByRole("button", { name: "Edit Positions, List" }));
    expect(await screen.findByRole("button", { name: "Save for approval" })).toBeEnabled();
  });

  it("says the wording could not be read, with a way to try again, rather than listing nothing", async () => {
    const user = userEvent.setup();
    vi.mocked(wordingApi.listEntries).mockRejectedValueOnce(new ApiRequestError({ code: "INTERNAL_ERROR", detail: "", status: 500, correlationId: "c" }));
    renderPage();

    expect(await screen.findByText("Wording couldn't be read just now")).toBeInTheDocument();
    expect(screen.queryByText(/No wording matches/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Review and approve 1" })).toBeInTheDocument();
  });

  it("shows the server's refusal under the field", async () => {
    const user = userEvent.setup();
    vi.mocked(wordingApi.saveDraft).mockRejectedValue(
      new ApiRequestError({
        code: "WORDING_FORBIDDEN_WORD",
        detail: "",
        status: 400,
        correlationId: "c",
        fieldErrors: { text: "“Nylas” can't appear on screen." },
      }),
    );
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));
    const field = await screen.findByRole("textbox", { name: "Your wording" });
    await user.type(field, " Fine.");
    await user.click(screen.getByRole("button", { name: "Save for approval" }));

    expect(await screen.findByText("“Nylas” can't appear on screen.")).toBeInTheDocument();
  });

  const mine = entry({
    draft: { text: "{name} is archived.", note: "Clearer", updatedBy: "Noor Rahman", updatedAt: "2026-12-05T09:00:00Z", outdated: false, mine: true },
  });
  const published = { version: 15, note: "Softer", publishedBy: "Noor Rahman", publishedAt: "2026-12-05T11:00:00Z", live: true, changes: [] };

  it("approves what someone else wrote, as it was read, and lists the reader's own apart", async () => {
    const user = userEvent.setup();
    vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 1, entries: [mine, drafted] });
    vi.mocked(wordingApi.publish).mockResolvedValue(published);
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Review and approve 1" }));

    const dialog = await screen.findByRole("dialog", { name: "Approve as release 15" });
    expect(within(dialog).getByText(/Written by Noor Rahman · “Softer”/)).toBeInTheDocument();
    expect(within(within(dialog).getByRole("region", { name: "Yours" })).getByText("{name} is archived.")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(1);
    const note = within(dialog).getByRole("textbox", { name: "What this release changes" });
    expect(note).toHaveValue("Softer");
    const approve = within(dialog).getByRole("button", { name: "Approve and publish 1" });
    await user.clear(note);
    expect(approve).toBeDisabled();
    await user.type(note, "Softer empty state");
    await user.click(approve);

    await waitFor(() =>
      expect(wordingApi.publish).toHaveBeenCalledWith("Softer empty state", [{ key: "clients.list.emptyBody", updatedAt: "2026-12-05T10:00:00Z" }]),
    );
  });

  it("offers no approval of the reader's own drafts, only that they wait", async () => {
    const user = userEvent.setup();
    vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 1, entries: [mine] });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Waiting for approval 1" }));

    const dialog = await screen.findByRole("dialog", { name: "Waiting for approval" });
    expect(within(dialog).getByText("You wrote these, so another super admin has to approve them.")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "Edit Positions, Archive" }));
    expect(await screen.findByText(/Another super admin has to approve this/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Review and approve" })).not.toBeInTheDocument();
  });

  it("publishes only what is ticked, and never an outdated draft", async () => {
    const user = userEvent.setup();
    const theirs = entry({ draft: { ...mine.draft!, mine: false, updatedBy: "Dana Aboud" } });
    const outdated = entry({ key: "a.old", page: "Assistant", draft: { ...mine.draft!, mine: false, outdated: true } });
    vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 1, entries: [theirs, drafted, outdated] });
    vi.mocked(wordingApi.publish).mockResolvedValue(published);
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Review and approve 3" }));
    const dialog = await screen.findByRole("dialog", { name: "Approve as release 15" });

    expect(within(dialog).getByRole("checkbox", { name: "Approve Assistant, Archive" })).toBeDisabled();
    await user.click(within(dialog).getByRole("checkbox", { name: "Approve Clients, List" }));
    await user.type(within(dialog).getByRole("textbox", { name: "What this release changes" }), "Toast");
    await user.click(within(dialog).getByRole("button", { name: "Approve and publish 1" }));

    await waitFor(() =>
      expect(wordingApi.publish).toHaveBeenLastCalledWith("Toast", [{ key: "positions.archive.archivedToast", updatedAt: "2026-12-05T09:00:00Z" }]),
    );
  });

  it("shows a draft that changed under the review as it is now, unticked", async () => {
    const user = userEvent.setup();
    const changed = { ...drafted, draft: { ...drafted.draft!, text: "No {units} at all.", updatedAt: "2026-12-05T10:30:00Z" } };
    vi.mocked(wordingApi.listEntries).mockResolvedValueOnce({ liveVersion: 14, otherApprovers: 1, entries: [drafted] });
    vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 1, entries: [changed] });
    vi.mocked(wordingApi.publish).mockRejectedValue(
      new ApiRequestError({ code: "WORDING_DRAFTS_MOVED_ON", detail: "", status: 409, correlationId: "c" }),
    );
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Review and approve 1" }));
    const dialog = await screen.findByRole("dialog", { name: "Approve as release 15" });
    await user.click(within(dialog).getByRole("button", { name: "Approve and publish 1" }));

    expect(await within(dialog).findByText(/read them again/)).toBeInTheDocument();
    expect(within(dialog).getByText("No {units} at all.")).toBeInTheDocument();
    expect(within(dialog).getByRole("checkbox", { name: "Approve Clients, List" })).not.toBeChecked();
    expect(within(dialog).getByRole("button", { name: "Approve and publish 0" })).toBeDisabled();
  });

  it("approves one draft from its own editor, until it is changed there", async () => {
    const user = userEvent.setup();
    const theirs = entry({ draft: { ...mine.draft!, mine: false, updatedBy: "Dana Aboud" } });
    vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 1, entries: [theirs, drafted] });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));
    expect(await screen.findByText(/^Dana Aboud wrote this/)).toBeInTheDocument();
    const field = screen.getByRole("textbox", { name: "Your wording" });
    await user.type(field, "!");
    expect(screen.queryByRole("button", { name: "Review and approve" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save for approval" })).toBeEnabled();
    await user.type(field, "{Backspace}");
    await user.click(screen.getByRole("button", { name: "Review and approve" }));

    const dialog = await screen.findByRole("dialog", { name: "Approve as release 15" });
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(1);
    expect(within(dialog).getByRole("checkbox", { name: "Approve Positions, Archive" })).toBeChecked();
  });

  it("tells the only super admin that nobody can approve what they save", async () => {
    const user = userEvent.setup();
    vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 0, entries: [entry()] });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));

    expect(await screen.findByText(/You are the only super admin/)).toBeInTheDocument();
  });

  it("stays on the page when the drawer was closed with Back before its save landed", async () => {
    const user = userEvent.setup();
    let land = (_: WordingEntry) => {};
    vi.mocked(wordingApi.saveDraft).mockReturnValue(new Promise((resolve) => (land = resolve)));
    const Back = () => {
      const navigate = useNavigate();
      return <button onClick={() => navigate(-1)}>Browser back</button>;
    };
    renderPage("texts", undefined, <Back />);
    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));
    await user.type(await screen.findByRole("textbox", { name: "Your wording" }), " Fine.");
    await user.click(screen.getByRole("button", { name: "Save for approval" }));

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("textbox", { name: "Your wording" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Browser back" }));
    expect(screen.queryByRole("textbox", { name: "Your wording" })).not.toBeInTheDocument();
    land(entry());

    expect(await screen.findByText(/^Saved for approval\./)).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Wording" })).toBeInTheDocument();
  });

  it("puts a word in braces at the end after a reset, not where the cursor stood in the old text", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Positions, Archive" }));
    const field = await screen.findByRole("textbox", { name: "Your wording" });
    await user.type(field, "x", { initialSelectionStart: 3, initialSelectionEnd: 3 });
    await user.click(screen.getByRole("button", { name: "Reset to shipped" }));
    await user.click(screen.getByRole("button", { name: "{name}" }));

    expect(field).toHaveValue("{name} archived. It stays in Reports. {name}");
  });

  it("starts another search at its best match, whatever the last one was sorted by", async () => {
    const user = userEvent.setup();
    const near = entry({ key: "a.near", page: "Assistant", placeholders: [], shippedText: "It stays archived in Reports", servedText: "It stays archived in Reports" });
    vi.mocked(wordingApi.listEntries).mockResolvedValue({ liveVersion: 14, otherApprovers: 1, entries: [near, entry()] });
    renderPage();
    const pages = () => grid().getAllByRole("button", { name: /^Edit / }).map((button) => button.getAttribute("aria-label"));
    const search = screen.getByRole("searchbox", { name: "Search wording" });
    await waitFor(() => expect(pages()).toHaveLength(2));
    await user.type(search, "stays");
    await user.click(screen.getByRole("button", { name: "Page column menu" }));
    await user.click(await screen.findByRole("button", { name: /Sort ascending/ }));

    await user.tripleClick(search);
    await user.paste("archived. it stays");
    expect(pages()).toEqual(["Edit Positions, Archive", "Edit Assistant, Archive"]);
  });

  it("without the publish action, drafts are saved but nothing publishes or moves", async () => {
    renderPage("texts", ["WORDING_MANAGE"]);

    expect(await screen.findByText("You can save drafts, not approve them.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Review and approve/ })).not.toBeInTheDocument();
  });

  it("lists the releases with their changes, and rolls back with a reason", async () => {
    const user = userEvent.setup();
    vi.mocked(wordingApi.putLive).mockResolvedValue({
      version: 1,
      note: "The shipped wording",
      publishedBy: null,
      publishedAt: "2026-10-01T10:00:00Z",
      live: true,
      changes: [],
    });
    renderPage("releases");

    expect(await screen.findByText("No {units} here yet.")).toBeInTheDocument();
    expect(screen.getByText("Written by Dana Aboud")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Roll back to release 1" }));
    const dialog = await screen.findByRole("dialog", { name: "Roll back to release 1" });
    await user.type(within(dialog).getByRole("textbox", { name: "Why roll back" }), "Read badly");
    await user.click(within(dialog).getByRole("button", { name: "Roll back to release 1" }));

    await waitFor(() => expect(wordingApi.putLive).toHaveBeenCalledWith(1, "Read badly"));
  });
});
