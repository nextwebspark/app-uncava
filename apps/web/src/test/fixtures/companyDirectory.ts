import type { CompanyDetail, CompanyPerson, CompanyRow } from "../../features/companies/api/types";

export function companyRow(overrides: Partial<CompanyRow> = {}): CompanyRow {
  return {
    id: "c1",
    name: "Gulf Marine Holding",
    logoUrl: null,
    industry: "Maritime",
    city: "Abu Dhabi",
    country: "United Arab Emirates",
    domain: "gulfmarine.example",
    apolloAccountId: null,
    groupName: null,
    relationship: "PROSPECT",
    clientSince: null,
    owner: { userId: "u1", name: "Lena Haddad", avatarUrl: null },
    decisionMakerNames: [],
    decisionMakerCount: 0,
    lastContact: null,
    goneQuiet: false,
    meetingsInYear: 0,
    offLimits: null,
    archivedAt: null,
    ...overrides,
  };
}

export function companyDetail(company: CompanyRow, overrides: Partial<CompanyDetail> = {}): CompanyDetail {
  return {
    company,
    offLimitsTerm: { mode: "NONE", until: null, coversGroup: false, reason: null, placementRole: null },
    colleagues: [],
    placements: [],
    ...overrides,
  };
}

export function companyPerson(overrides: Partial<CompanyPerson> = {}): CompanyPerson {
  return {
    companyId: "c1",
    personId: "p1",
    fullName: "Omar Rahman",
    title: "Group CEO",
    decisionRole: "DECISION_MAKER",
    placedByUs: false,
    lastContact: null,
    hasEmail: true,
    hasPhone: false,
    doNotContact: false,
    ...overrides,
  };
}
