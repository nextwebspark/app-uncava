import { describe, expect, it } from "vitest";
import type { OffLimitsCompany } from "../api/types";
import { offLimitsHolding } from "./sourcedCompany";

const held = (overrides: Partial<OffLimitsCompany>): OffLimitsCompany => ({
  companyId: "c1",
  companyName: "Meridian",
  apolloAccountId: null,
  domain: null,
  offLimits: { until: null, endingSoon: false, groupCompanyName: null },
  ...overrides,
});

describe("a sourced company held off-limits", () => {
  it("is matched by its database row, whatever it was renamed to", () => {
    const meridian = held({ apolloAccountId: "a1" });

    expect(offLimitsHolding([meridian], { apolloAccountId: "a1", companyName: "Meridian Energy Group" })).toBe(meridian);
  });

  it("is matched by its website when either side was typed by hand", () => {
    const meridian = held({ domain: "meridian.example" });

    expect(offLimitsHolding([meridian], { website: "https://www.meridian.example/about", companyName: "MEG" })).toBe(meridian);
  });

  it("is matched by its name as written when there is nothing better", () => {
    const meridian = held({});

    expect(offLimitsHolding([meridian], { companyName: " meridian " })).toBe(meridian);
  });

  it("is not matched by name when each is a different row of the database", () => {
    const meridian = held({ apolloAccountId: "a1" });

    expect(offLimitsHolding([meridian], { apolloAccountId: "a2", companyName: "Meridian" })).toBeUndefined();
    expect(offLimitsHolding([meridian], { companyName: "Meridian" })).toBe(meridian);
  });

  it("is not matched on what both lack", () => {
    expect(offLimitsHolding([held({})], { apolloAccountId: null, website: null, companyName: "Another" })).toBeUndefined();
  });
});
