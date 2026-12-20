import { briefWording } from "../wording";
/**
 * Common executive-package allowances, offered as suggestions when adding one. A consultant picks a
 * preset or types their own; either way the row is stored with whatever amount and frequency they
 * give it, and a preset asserts nothing about the money.
 */
export const benefitPresets = (): string[] => [
  briefWording.text("benefits.housingAllowance"),
  briefWording.text("benefits.carAllowance"),
  briefWording.text("benefits.companyCarDriver"),
  briefWording.text("benefits.schoolingAllowance"),
  briefWording.text("benefits.annualHomeLeave"),
  briefWording.text("benefits.flightsHomeCountry"),
  briefWording.text("benefits.healthInsuranceFamily"),
  briefWording.text("benefits.lifeDisabilityCover"),
  briefWording.text("benefits.relocationSupport"),
  briefWording.text("benefits.accommodation"),
  briefWording.text("benefits.clubMembership"),
  briefWording.text("benefits.educationAllowance"),
  briefWording.text("benefits.pensionEndOfService"),
];
