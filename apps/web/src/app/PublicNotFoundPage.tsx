import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { AuthLogo, buttonClassName, Card } from "../components/ui";
import { appShellWording } from "../components/layout/wording";

export function PublicNotFoundPage() {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-4 sm:p-6">
      <AuthLogo />
      <Card className="w-[420px] max-w-[94vw] text-center">
        <h1 ref={heading} tabIndex={-1} className="text-title font-semibold leading-tight outline-none">
          {appShellWording.text("publicNotFoundPage.weCouldntFindThatPage")}
        </h1>
        <p className="mb-6 mt-2 text-sm text-u-text2">
          {appShellWording.text("publicNotFoundPage.theAddressMayBeMistyped")}
        </p>
        <Link to="/login" className={buttonClassName("primary", "w-full")}>
          {appShellWording.text("publicNotFoundPage.signIn")}
        </Link>
        <p className="mt-4 text-note text-u-text2">
          {appShellWording.rich("publicNotFoundPage.newToUncavaCreateAccount", {}, {
            link: (chunks) => (
              <Link to="/signup" className="text-u-accent hover:underline">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </Card>
    </div>
  );
}
