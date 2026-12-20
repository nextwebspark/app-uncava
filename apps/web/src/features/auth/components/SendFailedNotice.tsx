import { SUPPORT_EMAIL } from "../../../lib/links";
import { signInWording } from "../wording";

/** A verification email that could not be sent, with the one way on that does not depend on email working. */
export function SendFailedNotice() {
  return (
    <div role="alert" className="mb-4 rounded-lg bg-u-offlimits-tint px-3 py-2.5 font-mono text-meta text-u-offlimits">
      {signInWording.rich("sendFailedNotice.weCouldntSendTheEmail", {}, {
        link: (chunks) => <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">{chunks}</a>,
      })}
    </div>
  );
}
