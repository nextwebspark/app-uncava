import { describe, expect, it } from "vitest";
import { companyPerson, companyRow } from "../../../test/fixtures/companyDirectory";
import { inView, peopleAt, searchCompanyRows, viewCounts } from "./companyViews";

const prospect = companyRow({ id: "prospect", name: "Prospect Co" });
const client = companyRow({
  id: "client",
  name: "Client Co",
  relationship: "ACTIVE_CLIENT",
  owner: null,
  offLimits: { until: "2027-01-31", endingSoon: true, groupCompanyName: null },
});
const past = companyRow({ id: "past", name: "Past Co", relationship: "PAST_CLIENT", goneQuiet: true, groupName: "Meridian" });
const archived = companyRow({
  id: "archived",
  name: "Archived Co",
  goneQuiet: true,
  offLimits: { until: "2027-01-31", endingSoon: true, groupCompanyName: null },
  archivedAt: "2026-10-01T00:00:00Z",
});
const all = [prospect, client, past, archived];

describe("company views", () => {
  it("counts each view, and an archived company in Archived alone", () => {
    expect(viewCounts(all, "u1")).toEqual({
      all: 3,
      mine: 2,
      prospects: 1,
      active: 1,
      past: 1,
      archived: 1,
      quiet: 1,
      "off-limits": 1,
    });
  });

  it("lists only an off-limits term that is ending soon", () => {
    const lasting = companyRow({ offLimits: { until: "2028-01-31", endingSoon: false, groupCompanyName: null } });
    const live = companyRow({ offLimits: { until: null, endingSoon: false, groupCompanyName: null } });

    expect([lasting, live].filter((company) => inView(company, "off-limits", "u1"))).toEqual([]);
  });

  it("holds nothing as mine for a company with no owner", () => {
    expect(inView(client, "mine", undefined)).toBe(false);
  });

  it("finds a company by its group, its owner or a decision-maker", () => {
    const led = companyRow({ id: "led", owner: null, decisionMakerNames: ["Omar Rahman"] });

    expect(searchCompanyRows(all, "meridian")).toEqual([past]);
    expect(searchCompanyRows([client, prospect], " haddad ")).toEqual([prospect]);
    expect(searchCompanyRows([prospect, led], "omar")).toEqual([led]);
  });

  it("lists the people at the companies in view, by their own words or their company's", () => {
    const omar = companyPerson({ companyId: "prospect" });
    const sara = companyPerson({ companyId: "archived", personId: "p2", fullName: "Sara Malik", title: "CHRO" });

    expect(peopleAt([omar, sara], [prospect], "").map(({ person }) => person)).toEqual([omar]);
    expect(peopleAt([omar, sara], all, "chro").map(({ person }) => person)).toEqual([sara]);
    expect(peopleAt([omar, sara], all, "prospect co").map(({ person }) => person)).toEqual([omar]);
  });
});
