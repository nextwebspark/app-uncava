import { formatNumber } from "../../../lib/format";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Button, Modal } from "../../../components/ui";
import { onRequestRefused } from "../../../lib/apiClient";
import * as workspaceApi from "../../workspace/api/workspaceApi";
import type { Member } from "../../workspace/api/types";
import type { Billing } from "../api/types";
import * as billingApi from "../api/billingApi";
import { BuyCreditsDialog } from "./BuyCreditsDialog";
import { PlansDialog } from "./PlansDialog";
import {
  billingRefusalOf,
  buyOptionOf,
  fairUseSubjectOf,
  formatBillingDate,
  formatResetDate,
  mailtoBilling,
  planOptionOf,
  trialOf,
  type BillingRefusal,
} from "../lib/billingView";
import { useIsWorkspaceAdmin } from "../../auth/useIsWorkspaceAdmin";
import { useBilling } from "../lib/useBilling";
import { billingWording } from "../wording";

/**
 * The out-of-credits, trial-ended and fair-use sheets, opened by a 402 `INSUFFICIENT_CREDITS` or `TRIAL_ENDED`, or a
 * 429 `FAIR_USE_REACHED`, from any request on any screen. Mounted once, above the routes; a caller that meets any of
 * them leaves it to this.
 */
export function BillingRefusalSheets() {
  const queryClient = useQueryClient();
  const [refusal, setRefusal] = useState<BillingRefusal | null>(null);
  const [next, setNext] = useState<NextDialog | null>(null);

  useEffect(
    () =>
      onRequestRefused((error) => {
        const read = billingRefusalOf(error);
        if (!read) return;
        setRefusal(read);
        void queryClient.invalidateQueries({ queryKey: billingApi.BILLING_KEY });
      }),
    [queryClient],
  );

  const close = () => setRefusal(null);
  const open = (dialog: NextDialog) => {
    close();
    setNext(dialog);
  };
  if (next) return <DialogFromSheet dialog={next} onClose={() => setNext(null)} />;
  if (refusal?.kind === "credits") return <OutOfCreditsSheet refusal={refusal} onClose={close} onOpen={open} />;
  if (refusal?.kind === "trialEnded") return <TrialEndedSheet refusal={refusal} onClose={close} onOpen={open} />;
  if (refusal?.kind === "fairUse") return <FairUseSheet refusal={refusal} onClose={close} />;
  return null;
}

/** Where a sheet's primary action leads: the packs, or the plans. */
type NextDialog = "buy" | "plans";

function OutOfCreditsSheet({
  refusal,
  onClose,
  onOpen,
}: {
  refusal: Extract<BillingRefusal, { kind: "credits" }>;
  onClose: () => void;
  onOpen: (dialog: NextDialog) => void;
}) {
  const isAdmin = useIsWorkspaceAdmin();
  const billing = useBilling();
  const { admin, settled } = useFirstAdmin(!isAdmin);
  const resetsAt = billing.data?.credits.resetsAt ?? refusal.resetsAt;

  const body = billingWording.text("billingRefusalSheets.creditsBody", {
    needs: refusal.required !== null ? "yes" : "no",
    required: refusal.required ?? 0,
    credits: formatNumber(refusal.required ?? 0),
    reset: resetsAt ? "yes" : "no",
    date: resetsAt ? formatResetDate(resetsAt) : "",
    who: isAdmin ? "self" : admin ? "named" : settled ? "unknown" : "pending",
    admin: admin?.fullName ?? "",
  });

  const primary = (
    <MoreCreditsAction
      isAdmin={isAdmin}
      billing={billing.data}
      admin={admin}
      adminSettled={settled}
      about="credits"
      onClose={onClose}
      onOpen={onOpen}
    />
  );

  return <RefusalSheet title={billingWording.text("billingRefusalSheets.noContactCreditsLeft")} body={body} primary={primary} onClose={onClose} />;
}

function TrialEndedSheet({
  refusal,
  onClose,
  onOpen,
}: {
  refusal: Extract<BillingRefusal, { kind: "trialEnded" }>;
  onClose: () => void;
  onOpen: (dialog: NextDialog) => void;
}) {
  const isAdmin = useIsWorkspaceAdmin();
  const billing = useBilling();
  const { admin, settled } = useFirstAdmin(!isAdmin);
  const endedAt = billing.data?.trialEndsAt ?? refusal.endedAt;

  const body = billingWording.text("billingRefusalSheets.trialEndedBody", {
    dated: endedAt ? "yes" : "no",
    date: endedAt ? formatBillingDate(endedAt) : "",
    who: isAdmin ? "self" : admin ? "named" : settled ? "unknown" : "pending",
    admin: admin?.fullName ?? "",
  });

  const primary = (
    <MoreCreditsAction
      isAdmin={isAdmin}
      billing={billing.data}
      admin={admin}
      adminSettled={settled}
      about="trial"
      onClose={onClose}
      onOpen={onOpen}
    />
  );

  return <RefusalSheet title={billingWording.text("common.yourTrialHasEnded")} body={body} primary={primary} onClose={onClose} />;
}

function DialogFromSheet({ dialog, onClose }: { dialog: NextDialog; onClose: () => void }) {
  const billing = useBilling();
  if (!billing.data) return null;
  return dialog === "plans" ? (
    <PlansDialog billing={billing.data} onClose={onClose} />
  ) : (
    <BuyCreditsDialog billing={billing.data} onClose={onClose} />
  );
}

/**
 * An admin's way to more credits — the packs, or the plans on a trial — or a member's way to ask an admin for them;
 * with no admin to ask, Uncava, so the sheet never offers only "Not now".
 */
/** @untranslated The subjects of an email to Uncava's billing team, who read English. */
const REFUSAL_SUBJECTS = {
  credits: "Contact credits are used up",
  trial: "Our Uncava trial has ended",
} as const;

function MoreCreditsAction({
  isAdmin,
  billing,
  admin,
  adminSettled,
  about,
  onClose,
  onOpen,
}: {
  isAdmin: boolean;
  billing: Billing | undefined;
  admin: Member | null;
  adminSettled: boolean;
  /** Which refusal the email is about. @untranslated A select key. */
  about: "credits" | "trial";
  onClose: () => void;
  onOpen: (dialog: NextDialog) => void;
}) {
  if (!isAdmin) {
    if (!admin) {
      if (!adminSettled || !billing) return null;
      return (
        <PrimaryLink href={mailtoBilling(billing, REFUSAL_SUBJECTS[about])} onClick={onClose}>
          {billingWording.text("common.contactUncava")}
        </PrimaryLink>
      );
    }
    return (
      <PrimaryLink href={askAdminHref(admin.email, billingWording.text("billingRefusalSheets.askAdminSubject", { about }))} onClick={onClose}>
        {billingWording.text("billingRefusalSheets.askSplitToAskFor", { name: admin.fullName.split(" ")[0], ask: billing && trialOf(billing) ? "plan" : "more" })}
      </PrimaryLink>
    );
  }
  if (!billing) return null;
  // A trial with no plan on record has nothing to buy, but it can still choose one.
  const buy = buyOptionOf(billing, isAdmin) ?? planOptionOf(billing, isAdmin);
  if (!buy) {
    return (
      <PrimaryLink href={mailtoBilling(billing, REFUSAL_SUBJECTS[about])} onClick={onClose}>
        {billingWording.text("common.contactUncava")}
      </PrimaryLink>
    );
  }
  if (buy.kind === "contact") {
    return (
      <PrimaryLink href={buy.href} onClick={onClose}>
        {buy.label}
      </PrimaryLink>
    );
  }
  return (
    <Button type="button" onClick={() => onOpen(buy.kind === "plans" ? "plans" : "buy")}>
      {buy.label}
    </Button>
  );
}

function FairUseSheet({
  refusal,
  onClose,
}: {
  refusal: Extract<BillingRefusal, { kind: "fairUse" }>;
  onClose: () => void;
}) {
  const billing = useBilling();
  const body = billingWording.text("billingRefusalSheets.fairUseBody", {
    use: refusal.use ?? "none",
    reset: refusal.resetsAt ? "yes" : "no",
    date: refusal.resetsAt ? formatResetDate(refusal.resetsAt) : "",
  });

  return (
    <RefusalSheet
      title={billingWording.text("billingRefusalSheets.youveReachedThisMonthsFair")}
      body={body}
      primary={
        billing.data && (
          <PrimaryLink href={mailtoBilling(billing.data, fairUseSubjectOf(refusal.use))} onClick={onClose}>
            {billingWording.text("common.talkToUs")}
          </PrimaryLink>
        )
      }
      onClose={onClose}
    />
  );
}

function RefusalSheet({
  title,
  body,
  primary,
  onClose,
}: {
  title: string;
  body: string;
  primary: ReactNode;
  onClose: () => void;
}) {
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      className="md:w-[420px]"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            {billingWording.text("billingRefusalSheets.notNow")}
          </Button>
          {primary}
        </>
      }
    >
      <p className="text-[13px]/[1.55] text-u-text2">{body}</p>
    </Modal>
  );
}

function PrimaryLink({ href, onClick, children }: { href: string; onClick: () => void; children: ReactNode }) {
  return (
    <a
      href={href}
      onClick={onClick}
      className="flex items-center justify-center gap-2 rounded-[6px] border border-u-accent-solid bg-u-accent-solid px-3.5 py-2.5 text-[13.5px] font-medium text-white transition hover:border-u-accent-solid-hover hover:bg-u-accent-solid-hover"
    >
      {children}
    </a>
  );
}

/**
 * The admin a member asks: the roster's first, read only when a member's sheet opens. `settled` tells "no admin" from
 * "not read yet", so a member is never pointed at Uncava for the moment the roster takes to arrive.
 */
function useFirstAdmin(enabled: boolean): AdminLookup {
  const members = useQuery({
    queryKey: workspaceApi.MEMBERS_KEY,
    queryFn: () => workspaceApi.members(),
    enabled,
  });
  return {
    admin: members.data?.find((member) => member.roles.includes("ADMIN")) ?? null,
    settled: members.isSuccess || members.isError,
  };
}

interface AdminLookup {
  admin: Member | null;
  settled: boolean;
}

function askAdminHref(email: string, subject: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}
