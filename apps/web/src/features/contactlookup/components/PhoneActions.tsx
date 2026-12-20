import { NetworkMark } from "../../../components/ui/NetworkMark";
import { cn } from "../../../lib/cn";
import type { CandidatePhone } from "../../candidates/api/types";
import { addedCallingCodeOf, dialHrefOf, offersWhatsApp, whatsappHrefOf } from "../lib/phoneLinks";
import { isReachable, type PhoneReach } from "../lib/phoneReach";
import { usePendingContacts } from "../../outreach/calling/pendingContactsContext";
import { CopyContactButton } from "./CopyContactButton";
import { contactLookupWording } from "../wording";

export type { PhoneReach };


/** The number as the button: it dials through the device's own phone app, or reads as text where nobody may call. */
export function PhoneNumberLink({
  phone,
  reach,
  className,
}: {
  phone: CandidatePhone;
  reach: PhoneReach;
  className?: string;
}) {
  const href = dialHrefOf(phone);
  const tray = usePendingContacts();
  if (!isReachable(reach) || !href) {
    return (
      <span title={textTitleOf(reach)} className={cn("min-w-0 truncate", className)}>
        {phone.number}
      </span>
    );
  }
  return (
    <a
      href={href}
      aria-label={contactLookupWording.text("phoneActions.callPersonNameOnNumber", {
        personName: reach.personName,
        number: phone.number,
      })}
      title={callTitleOf(phone, reach)}
      onClick={(event) =>
        reach.target && tray?.reachOut(event, "call", phone, reach.target, () => window.location.assign(href))
      }
      className={cn("min-w-0 truncate hover:underline", className)}
    >
      {phone.number}
    </a>
  );
}

/**
 * WhatsApp's own mark, opening the chat in a new tab (wa.me hands it to the app where it is installed). Without a
 * calling code the mark stays, faded, and opens Edit contact details for whoever may edit.
 */
export function WhatsAppLink({ phone, reach, size = 14 }: { phone: CandidatePhone; reach: PhoneReach; size?: number }) {
  const tray = usePendingContacts();
  if (!isReachable(reach) || !offersWhatsApp(phone)) return null;
  const href = whatsappHrefOf(phone);
  if (!href && reach.onAddCountryCode) {
    return (
      <button
        type="button"
        onClick={reach.onAddCountryCode}
        aria-label={contactLookupWording.text("phoneActions.addCountryCode")}
        title={contactLookupWording.text("phoneActions.addCountryCode")}
        className="flex flex-none rounded-md p-1 opacity-35 transition hover:bg-u-raised hover:opacity-100"
      >
        <NetworkMark network="whatsapp" size={size} />
      </button>
    );
  }
  if (!href) {
    return (
      <span role="img" aria-label={contactLookupWording.text("phoneActions.addCountryCode")} title={contactLookupWording.text("phoneActions.addCountryCode")} className="flex flex-none p-1 opacity-35">
        <NetworkMark network="whatsapp" size={size} />
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={contactLookupWording.text("phoneActions.whatsAppPersonName", { personName: reach.personName })}
      title="WhatsApp"
      onClick={(event) =>
        reach.target &&
        tray?.reachOut(event, "whatsapp", phone, reach.target, () => window.open(href, "_blank", "noopener,noreferrer"))
      }
      className="flex flex-none rounded-md p-1 transition hover:bg-u-raised"
    >
      <NetworkMark network="whatsapp" size={size} />
    </a>
  );
}

/** Copy, which counts as a dial: whoever copies a number is about to ring it from another phone. */
export function CopyPhoneButton({
  phone,
  reach,
  size,
  className,
}: {
  phone: CandidatePhone;
  reach: PhoneReach;
  size?: number;
  className?: string;
}) {
  const tray = usePendingContacts();
  const target = reach.target;
  return (
    <CopyContactButton
      what="Phone"
      value={phone.number}
      size={size}
      className={className}
      onPress={target && tray ? (copy) => tray.reachOut(null, "copy", phone, target, copy) : undefined}
    />
  );
}

/** Says a calling code was added from the person's or the firm's country; the written number is unchanged. */
export function AddedCodePill({ phone, reach }: { phone: CandidatePhone; reach: PhoneReach }) {
  const code = addedCallingCodeOf(phone);
  if (!isReachable(reach) || !code) return null;
  return (
    <span
      title={contactLookupWording.text("phoneActions.addedFromTheSavedNumberIs", {
        addedFrom: addedFromOf(phone, code, reach),
      })}
      className="inline-flex flex-none items-center rounded bg-u-raised px-1.5 py-0.5 font-mono text-meta text-u-text3"
    >
      {contactLookupWording.text("phoneActions.codeFrom", { code, source: phone.countrySource === "location" ? "location" : "firm" })}
    </span>
  );
}

export function SaveInternationalButton({ phone, reach }: { phone: CandidatePhone; reach: PhoneReach }) {
  const onSave = reach.onSaveInternational;
  if (!isReachable(reach) || !onSave || !addedCallingCodeOf(phone) || !phone.international) return null;
  return (
    <button
      type="button"
      onClick={() => onSave(phone)}
      className="basis-full text-start font-mono text-meta font-medium text-u-accent hover:underline"
    >
      {contactLookupWording.text("phoneActions.saveAsInternational", { international: phone.international })}
    </button>
  );
}

function textTitleOf(reach: PhoneReach): string | undefined {
  if (reach.doNotContact) return contactLookupWording.text("phoneActions.doNotContactIsSet");
  return reach.mayReachOut ? undefined : contactLookupWording.text("phoneActions.youCanReadThisNumber");
}

function callTitleOf(phone: CandidatePhone, reach: PhoneReach): string {
  const code = addedCallingCodeOf(phone);
  if (code && phone.international) return contactLookupWording.text("phoneActions.callInternationalAddedFrom", {
    international: phone.international,
    addedFrom: addedFromOf(phone, code, reach),
  });
  return phone.lineType === "landline" ? contactLookupWording.text("phoneActions.callNumberLandline", { number: phone.number }) : contactLookupWording.text("phoneActions.callNumber", { number: phone.number });
}

function addedFromOf(phone: CandidatePhone, code: string, reach: PhoneReach): string {
  const firstName = reach.personName.split(" ")[0];
  return phone.countrySource === "location" && reach.locationCountry
    ? contactLookupWording.text("phoneActions.addedFromSLocation", {
      code,
      firstName,
      locationCountry: reach.locationCountry,
    })
    : contactLookupWording.text("phoneActions.addedFromYourFirmsCountry", { code });
}
