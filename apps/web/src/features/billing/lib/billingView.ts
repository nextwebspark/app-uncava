import { formatCurrencyAmount } from "../../../lib/language/format";
import { ApiRequestError } from "../../../lib/apiClient";
import { formatNumber } from "../../../lib/format";
import type { Billing, BillingInterval, BillingPlanOffer, FairUseKind } from "../api/types";
import { formatDate, formatShortDate } from "../../../lib/datetime";
import { billingWording } from "../wording";

export type CreditTone = "warn" | "out";

const DAY_MS = 86_400_000;

/** The app's own trial, still unpaid: how many days are left, rounded up, and whether it has ended. */
export interface Trial {
  endsAt: string;
  daysLeft: number;
  ended: boolean;
}

export function trialOf(billing: Billing, now: number = Date.now()): Trial | null {
  if (!billing.trialEndsAt) return null;
  const left = new Date(billing.trialEndsAt).getTime() - now;
  return { endsAt: billing.trialEndsAt, daysLeft: Math.max(0, Math.ceil(left / DAY_MS)), ended: left <= 0 };
}

export function daysLeftLabel(days: number): string {
  return billingWording.text("billingView.days", { days });
}

/**
 * The topbar chip. On a trial the days left always lead — the deadline is the fact that matters most then — coloured
 * by the deadline alone, and a credit level from 80% used rides beside it in its own colour; off a trial it is absent
 * below 80% used, then what is left, then used up.
 */
export function creditChipOf(billing: Billing): CreditChip | null {
  if (!billing.enforced) return null;
  const trial = trialOf(billing);
  if (trial?.ended) {
    return { kind: "trial", tone: "out", label: billingWording.text("billingView.trialEnded"), shortLabel: billingWording.text("billingView.ended"), credits: null };
  }
  const credits = creditsLineOf(billing.credits);
  if (trial) {
    return {
      kind: "trial",
      tone: trial.daysLeft <= 3 ? "warn" : "trial",
      label: billingWording.text("billingView.trialDaysLeftLabel", { daysLeftLabel: daysLeftLabel(trial.daysLeft) }),
      shortLabel: `${trial.daysLeft}d`,
      credits,
    };
  }
  if (!credits) return null;
  return {
    kind: "credits",
    tone: credits.tone,
    label: credits.label,
    shortLabel: billing.credits.level === "OUT" ? "0" : formatNumber(billing.credits.left),
    credits: null,
  };
}

function creditsLineOf(credits: Billing["credits"]): CreditsLine | null {
  switch (credits.level) {
    case "OK":
      return null;
    case "OUT":
      return { tone: "out", label: billingWording.text("billingView.outOfContactCredits") };
    default:
      return { tone: "warn", label: billingWording.text("billingView.leftContactCreditsLeft", { left: formatNumber(credits.left) }) };
  }
}

export interface CreditsLine {
  tone: CreditTone;
  label: string;
}

export interface CreditChip {
  kind: "trial" | "credits";
  tone: CreditTone | "trial";
  label: string;
  /** What fits beside the icon on a phone. */
  shortLabel: string;
  /** A trial's credit level, once it has reached 80% used. */
  credits: CreditsLine | null;
}

/**
 * How an admin gets more credits: the Buy more credits dialog on a workspace paying Stripe by card, the plans on a
 * trial, or a word to Uncava wherever Stripe is not offered or the workspace is invoiced. A member is offered neither —
 * only an admin buys.
 */
export type BuyOption =
  | { kind: "buy"; label: string }
  | { kind: "plans"; label: string }
  | { kind: "contact"; label: string; href: string };

/** @untranslated The subjects of an email to Uncava's billing team, who read English. */
const MAIL_SUBJECTS = {
  choosePlan: "Choose a plan",
  moreCredits: "More contact credits",
  changePlan: "Change plan",
} as const;

/** @untranslated An email to Uncava's billing team, who read English. */
function planSubject(name: string): string {
  return `${name} plan`;
}

export function buyOptionOf(billing: Billing, isAdmin: boolean): BuyOption | null {
  if (!isAdmin || !billing.plan) return null;
  if (billing.trialEndsAt) {
    return billing.stripeOffered && billing.plans.length > 0
      ? { kind: "plans", label: billingWording.text("common.chooseAPlan") }
      : { kind: "contact", label: billingWording.text("common.contactUncava"), href: mailtoBilling(billing, MAIL_SUBJECTS.choosePlan) };
  }
  if (paysByCard(billing) && billing.packs.length > 0) {
    return { kind: "buy", label: billingWording.text("common.buyMoreCredits") };
  }
  return { kind: "contact", label: billingWording.text("common.contactUncava"), href: mailtoBilling(billing, MAIL_SUBJECTS.moreCredits) };
}

/** How an admin changes the plan: the plans dialog where Stripe takes payment, or a word to Uncava where it does not. */
export type PlanOption = { kind: "plans"; label: string } | { kind: "contact"; label: string; href: string };

export function planOptionOf(billing: Billing, isAdmin: boolean): PlanOption | null {
  if (!isAdmin) return null;
  if (!billing.stripeOffered || billing.status === "INVOICED" || billing.plans.length === 0) {
    return { kind: "contact", label: billingWording.text("common.contactUncava"), href: mailtoBilling(billing, billing.plan ? MAIL_SUBJECTS.changePlan : MAIL_SUBJECTS.choosePlan) };
  }
  if (billing.trialEndsAt) return { kind: "plans", label: billingWording.text("common.chooseAPlan") };
  return { kind: "plans", label: hasLivePlan(billing) ? billingWording.text("billingView.changePlan") : billingWording.text("common.seePlans") };
}

/** Whether Stripe bills this workspace by card now: its plan is then changed in the Customer Portal. */
export function paysByCard(billing: Billing): boolean {
  return billing.stripeOffered && billing.paymentMethod.kind === "CARD";
}

function hasLivePlan(billing: Billing): boolean {
  return billing.plan !== null && billing.status !== "CANCELLED";
}

/** What a plan card offers: the plan in force, Enterprise's conversation, or a move Stripe takes payment for. */
export type PlanChoice =
  | { kind: "current"; label: string }
  | { kind: "talk"; label: string; href: string }
  | { kind: "checkout"; label: string; available: boolean }
  | { kind: "portal"; label: string };

export function planChoiceOf(billing: Billing, offer: BillingPlanOffer, interval: BillingInterval): PlanChoice {
  if (offer.custom) return { kind: "talk", label: billingWording.text("common.talkToUs"), href: mailtoBilling(billing, planSubject(offer.name)) };
  if (paysByCard(billing)) {
    if (billing.plan?.code !== offer.code) return { kind: "portal", label: billingWording.text("billingView.switchToName", { name: offer.name }) };
    if (billing.interval === interval) return { kind: "current", label: billingWording.text("billingView.currentPlan") };
    return { kind: "portal", label: interval === "ANNUAL" ? billingWording.text("billingView.switchToYearly") : billingWording.text("billingView.switchToMonthly") };
  }
  return { kind: "checkout", label: billingWording.text("billingView.chooseName", { name: offer.name }), available: offer.checkoutIntervals.includes(interval) };
}

/** A staff seat's price a month on the workspace's plan, or null where its price is agreed with Uncava. */
export function seatCostOf(billing: Billing): number | null {
  if (!billing.enforced) return null;
  return billing.plan && billing.status !== "CANCELLED" ? billing.seatPriceFils : null;
}

const CARD_BRANDS: Record<string, string> = {
  get american_express() { return billingWording.text("billingView.amex"); },
  get cartes_bancaires() { return billingWording.text("billingView.cartesBancaires"); },
  get diners_club() { return billingWording.text("billingView.dinersClub"); },
  eftpos_australia: "eftpos",
  jcb: "JCB",
  get union_pay() { return billingWording.text("billingView.unionPay"); },
};

/** Stripe's display brand → what the card says: "visa" → "Visa", "american_express" → "Amex". */
export function cardBrandLabel(brand: string): string {
  return CARD_BRANDS[brand] ?? brand.charAt(0).toUpperCase() + brand.slice(1).replaceAll("_", " ");
}

/** What one more staff seat costs a workspace Stripe bills by card, said before an admin adds it. */
export interface SeatCharge {
  planName: string;
  /** A seat a month in fils; on a yearly plan, its monthly share of the year. */
  monthlyFils: number;
  annual: boolean;
  /** Stripe's proration were the seat added now, to the whole dirham; null without a period end or once it passed. */
  nowFils: number | null;
  until: string | null;
  seatsAfter: number;
  monthlyTotalFils: number;
}

export function seatChargeOf(billing: Billing, now: number = Date.now()): SeatCharge | null {
  const monthlyFils = paysByCard(billing) ? seatCostOf(billing) : null;
  if (monthlyFils === null || !billing.plan) return null;
  const annual = billing.interval === "ANNUAL";
  const seatsAfter = billing.seats + 1;
  return {
    planName: billing.plan.name,
    monthlyFils,
    annual,
    nowFils: billing.renewsAt ? proratedFils(monthlyFils * (annual ? 12 : 1), billing.renewsAt, annual, now) : null,
    until: billing.renewsAt,
    seatsAfter,
    monthlyTotalFils: monthlyFils * seatsAfter,
  };
}

function proratedFils(periodFils: number, endsAt: string, annual: boolean, now: number): number | null {
  const end = new Date(endsAt);
  const start = periodStartOf(end, annual);
  const left = end.getTime() - now;
  if (left <= 0) return null;
  const share = Math.min(left, end.getTime() - start.getTime()) / (end.getTime() - start.getTime());
  return Math.round((periodFils * share) / 100) * 100;
}

/** The anchor one period before `end`, held to the month's last day as Stripe holds it: Mar 31 → Feb 28. */
function periodStartOf(end: Date, annual: boolean): Date {
  const year = end.getUTCFullYear() - (annual ? 1 : 0);
  const month = end.getUTCMonth() - (annual ? 0 : 1);
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const start = new Date(end);
  start.setUTCFullYear(year, month, Math.min(end.getUTCDate(), lastDay));
  return start;
}

/** UAE VAT, which Stripe Tax adds at checkout on top of every price shown. */
export const VAT_RATE = 0.05;

export function withVat(fils: number): number {
  return Math.round(fils * (1 + VAT_RATE));
}

export type BannerTone = "red" | "warn" | "info";

export interface BillingBanner {
  tone: BannerTone;
  title: string;
  body: string;
  action: BuyOption | null;
}

/**
 * The one banner the page draws, most pressing first: a failed payment, an ended trial, credits used up, 80/90%, a
 * trial's days left, then invoiced.
 */
export function billingBannerOf(billing: Billing, isAdmin: boolean): BillingBanner | null {
  const { credits } = billing;
  const resets = formatResetDate(credits.resetsAt);
  const trial = trialOf(billing);
  if (billing.status === "PAST_DUE") {
    return {
      tone: "red",
      title: billingWording.text("billingView.weCouldntTakeThisMonths"),
      body: isAdmin
        ? billingWording.text("billingView.theCardWillBeTried")
        : billingWording.text("billingView.theCardWillBeTriedAgain"),
      action: null,
    };
  }
  if (trial?.ended) {
    return {
      tone: "red",
      title: billingWording.text("common.yourTrialHasEnded"),
      body: billingWording.text("billingView.trialEndedBody", { admin: isAdmin ? "yes" : "no" }),
      action: buyOptionOf(billing, isAdmin),
    };
  }
  if (trial && credits.level === "OUT") {
    return {
      tone: "red",
      title: billingWording.text("billingView.yourTrialsContactCreditsAre"),
      body: billingWording.text("billingView.chooseAPlanToGet", { resetDate: formatResetDate(trial.endsAt) }),
      action: buyOptionOf(billing, isAdmin),
    };
  }
  if (billing.plan && credits.level === "OUT") {
    return {
      tone: "red",
      title: billingWording.text("billingView.thisMonthsContactCreditsAre"),
      body: billingWording.text("billingView.creditsOutBody", { admin: isAdmin ? "yes" : "no", resets }),
      action: buyOptionOf(billing, isAdmin),
    };
  }
  if (billing.plan && (credits.level === "EIGHTY" || credits.level === "NINETY")) {
    return {
      tone: "warn",
      title: billingWording.text("billingView.usedPercentOfThisMonthsContact", { usedPercent: credits.usedPercent }),
      body: billingWording.text("billingView.leftLeftUntilTheyReset", { left: formatNumber(credits.left), resets }),
      action: buyOptionOf(billing, isAdmin),
    };
  }
  if (trial) {
    return {
      tone: trial.daysLeft <= 3 ? "warn" : "info",
      title: billingWording.text("billingView.nameTrialDaysLeftLabel", {
        name: billing.plan?.name ?? billingWording.text("billingView.pro"),
        daysLeftLabel: daysLeftLabel(trial.daysLeft),
      }),
      body: billingWording.text("billingView.trialEndsBody", { date: formatResetDate(trial.endsAt), admin: isAdmin ? "yes" : "no" }),
      action: buyOptionOf(billing, isAdmin),
    };
  }
  if (billing.status === "INVOICED") {
    return {
      tone: "info",
      title: billingWording.text("billingView.paidByInvoice"),
      body: billingWording.text("billingView.uncavaInvoicesThisWorkspaceEach", { contactEmail: billing.contactEmail }),
      action: null,
    };
  }
  return null;
}

/** Fils → "AED 499", or "AED 499.50" where there are fils to show. */
export function formatAed(fils: number): string {
  const dirhams = fils / 100;
  return formatCurrencyAmount("AED", dirhams, {
    minimumFractionDigits: Number.isInteger(dirhams) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** An instant → "1 Nov" in the person's date format. In UTC, because the billing month is counted in UTC. */
export function formatResetDate(isoInstant: string): string {
  return formatShortDate(isoInstant, { timeZone: "UTC" }) ?? "—";
}

/** An instant → "01 Nov 2026" in the person's date format, in UTC for the same reason. */
export function formatBillingDate(isoInstant: string): string {
  return formatDate(isoInstant, { timeZone: "UTC" });
}

/** A message to Uncava about billing, to the address the billing read names. */
export function mailtoBilling(billing: Billing, subject: string): string {
  return `mailto:${billing.contactEmail}?subject=${encodeURIComponent(subject)}`;
}

/** What each fair-use kind is called where it is pressed. */
/** @untranslated The subject of an email to Uncava's billing team, who read English. */
export const FAIR_USE_FEATURES: Record<FairUseKind, string> = {
  PEOPLE_SEARCH_PAGE: "People Search",
  SOURCING_RUN: "Find executives",
  AI_ENRICH: "AI assistance",
  OUTREACH_OPENER: "Writing outreach openers",
  ASSISTANT_ASK: "The assistant",
};

/** @untranslated The subject of an email to Uncava's billing team, who read English. */
export function fairUseSubjectOf(use: FairUseKind | null): string {
  return `More fair use for ${use ? FAIR_USE_FEATURES[use] : "This feature"}`;
}

/** A refusal one of the billing sheets answers, read off the problem the server sent. */
export type BillingRefusal =
  | { kind: "credits"; required: number | null; available: number | null; resetsAt: string | null }
  | { kind: "fairUse"; use: FairUseKind | null; resetsAt: string | null }
  | { kind: "trialEnded"; endedAt: string | null };

export function billingRefusalOf(error: unknown): BillingRefusal | null {
  if (!(error instanceof ApiRequestError)) return null;
  const { problem } = error;
  if (problem.code === "INSUFFICIENT_CREDITS") {
    return {
      kind: "credits",
      required: problem.required ?? null,
      available: problem.available ?? null,
      resetsAt: problem.resetsAt ?? null,
    };
  }
  if (problem.code === "TRIAL_ENDED") {
    return { kind: "trialEnded", endedAt: problem.trialEndedAt ?? null };
  }
  if (problem.code === "FAIR_USE_REACHED") {
    const use = problem.kind && problem.kind in FAIR_USE_FEATURES ? (problem.kind as FairUseKind) : null;
    return { kind: "fairUse", use, resetsAt: problem.resetsAt ?? null };
  }
  return null;
}

/** Whether a failure is one the billing sheets answer, so its caller says nothing more. */
export function isBillingRefusal(error: unknown): boolean {
  return billingRefusalOf(error) !== null;
}

/** "1 credit" / "5 credits": the price a paid button carries under it. */
/** The prices the Find buttons carry, none where billing is switched off. */
export function shownPricesOf(billing: Billing | undefined): Billing["prices"] | undefined {
  return billing?.enforced ? billing.prices : undefined;
}

export function creditsLabel(credits: number): string {
  return billingWording.text("billingView.creditsPrice", { credits: formatNumber(credits), count: credits });
}
