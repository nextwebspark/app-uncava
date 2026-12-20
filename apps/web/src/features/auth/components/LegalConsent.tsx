import { ConsentCheckbox } from "../../../components/ui";
import { PRIVACY_URL, TERMS_URL } from "../../../lib/links";
import { signInWording } from "../wording";

/**
 * The terms tick (#928): unticked, on the password signup, the invited signup, a first provider sign-in and the
 * re-acceptance sheet alike, so the account's recorded acceptance is always something the person did.
 */
export function LegalConsent({
  checked,
  onChange,
  error,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  className?: string;
}) {
  return (
    <ConsentCheckbox checked={checked} onChange={onChange} error={error} className={className}>
      {signInWording.rich("legalConsent.iAgreeToTheLink", {}, {
        span: (chunks) => <span className="sr-only">{chunks}</span>,
        link: (chunks) => <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="text-u-accent hover:underline">{chunks}</a>,
        span2: (chunks) => <span className="sr-only">{chunks}</span>,
        link2: (chunks) => <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="text-u-accent hover:underline">{chunks}</a>,
      })}
    </ConsentCheckbox>
  );
}
