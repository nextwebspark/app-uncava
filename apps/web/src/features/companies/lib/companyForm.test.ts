import { describe, expect, it } from "vitest";
import { companyRow } from "../../../test/fixtures/companyDirectory";
import { addPayloadOf, companyFormSchema, companyValuesOf, editPayloadOf, newCompanyValues } from "./companyForm";

const typed = { ...newCompanyValues("u1"), name: "Harbour Group", city: "Dubai", clientSince: "2024-02-01" };

describe("company form", () => {
  it("sends a pick's id and industry, never what the screen showed of it", () => {
    expect(addPayloadOf(typed, { apolloAccountId: "apollo-1", industry: "logistics" })).toEqual({
      apolloAccountId: "apollo-1",
      industry: "logistics",
      relationship: "PROSPECT",
      clientSince: null,
      ownerUserId: "u1",
      groupName: null,
    });
  });

  it("sends a typed company's own facts, less the ones left empty", () => {
    const payload = addPayloadOf(typed, null);

    expect(payload).toMatchObject({ name: "Harbour Group", city: "Dubai" });
    expect(payload.website).toBeUndefined();
  });

  it("drops the client date of a prospect, which has never been one", () => {
    expect(addPayloadOf(typed, null).clientSince).toBeNull();
    expect(addPayloadOf({ ...typed, relationship: "PAST_CLIENT" }, null).clientSince).toBe("2024-02-01");
  });

  it("gives back what a company holds when nothing was changed", () => {
    const company = companyRow({ relationship: "ACTIVE_CLIENT", clientSince: "2024-02-01", groupName: "Meridian" });

    expect(editPayloadOf(companyValuesOf(company))).toEqual({
      name: "Gulf Marine Holding",
      industry: "Maritime",
      city: "Abu Dhabi",
      country: "United Arab Emirates",
      website: "gulfmarine.example",
      relationship: "ACTIVE_CLIENT",
      clientSince: "2024-02-01",
      ownerUserId: "u1",
      groupName: "Meridian",
    });
  });

  it("refuses a missing name and an address that is no website", () => {
    const refused = companyFormSchema.safeParse({ ...typed, name: "  ", website: "not a site" });

    expect(refused.error?.issues.map((issue) => issue.path[0])).toEqual(["name", "website"]);
    expect(refused.error?.issues[0].message).toBe("Enter the company name");
  });
});
