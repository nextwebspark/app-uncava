import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { companyDetail, companyRow } from "../../../test/fixtures/companyDirectory";
import type { OffLimits, OffLimitsTerm } from "../api/types";
import { offLimitsSentence, sourcingFlagTitle } from "./offLimitsSentence";

const term = (overrides: Partial<OffLimitsTerm>): OffLimitsTerm => ({
  mode: "NONE",
  until: null,
  coversGroup: false,
  reason: null,
  placementRole: null,
  ...overrides,
});
const holds = (overrides: Partial<OffLimits> = {}): OffLimits => ({
  until: null,
  endingSoon: false,
  groupCompanyName: null,
  ...overrides,
});

describe("off-limits sentence", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-10T08:00:00Z") });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["nothing agreed", term({}), null],
    ["a live search", term({ mode: "WHILE_LIVE" }), holds()],
    ["no search yet", term({ mode: "WHILE_LIVE" }), null],
    ["a date ahead", term({ mode: "UNTIL", until: "2027-06-30" }), holds({ until: "2027-06-30" })],
  ])("says first that work can be pitched for, with %s", (_, offLimitsTerm, offLimits) => {
    const sentence = offLimitsSentence(companyDetail(companyRow({ offLimits }), { offLimitsTerm }));

    expect(sentence).toMatch(/^You can pitch for work here/);
  });

  it("names the group a term covers, and the placement its date came from", () => {
    const company = companyRow({ groupName: "Meridian Holdings", offLimits: holds({ until: "2027-06-30" }) });
    const offLimitsTerm = term({ mode: "UNTIL", until: "2027-06-30", coversGroup: true, placementRole: "Group CFO" });

    const sentence = offLimitsSentence(companyDetail(company, { offLimitsTerm }));

    expect(sentence).toContain("across Meridian Holdings and its companies");
    expect(sentence).toContain("from the Group CFO placement");
  });

  it("names the company whose term reaches this one through the group", () => {
    const company = companyRow({ offLimits: holds({ until: "2027-06-30", groupCompanyName: "Meridian Energy" }) });

    expect(offLimitsSentence(companyDetail(company))).toContain("Meridian Energy");
  });

  it("says a date that has passed has ended", () => {
    const offLimitsTerm = term({ mode: "UNTIL", until: "2026-12-09" });

    expect(offLimitsSentence(companyDetail(companyRow(), { offLimitsTerm }))).toMatch(/ended/i);
  });

  it("tells a sourcing screen until when, or that a search is live", () => {
    expect(sourcingFlagTitle(holds({ until: "2027-06-30" }))).toContain("2027");
    expect(sourcingFlagTitle(holds())).toMatch(/search is live/i);
  });
});
