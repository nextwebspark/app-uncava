import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, LinesSkeleton } from "../../../../components/ui";
import { codeOf } from "../../../../lib/errorCodes";
import { useWording } from "../../../../lib/wording/useWording";
import { useAuth } from "../../../auth/AuthProvider";
import { PlatformTwoFactorRequired } from "../../components/PlatformTwoFactorRequired";
import * as wordingApi from "../api/wordingApi";
import { PublishWordingDialog } from "../components/PublishWordingDialog";
import { WordingReleases } from "../components/WordingReleases";
import { WordingTexts } from "../components/WordingTexts";
import { WordingToolbar, type WordingTab } from "../components/WordingToolbar";
import { WORDING_PATH, WORDING_RELEASES_PATH } from "../lib/wordingLabels";
import { platformWording } from "../wording";

/** Platform → Wording: the English people read, found in a grid, drafted here and published as releases. */
export default function WordingPage({ tab }: { tab: WordingTab }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canPublish = user?.platformActions.includes("WORDING_PUBLISH") ?? false;
  const words = useWording(platformWording, ["readFailed", "readFailedBody"]);
  const [publishing, setPublishing] = useState(false);

  const { data, isPending, error, refetch } = useQuery({
    queryKey: wordingApi.WORDING_ENTRIES_KEY,
    queryFn: ({ signal }) => wordingApi.listEntries(signal),
  });
  const drafts = useMemo(() => (data?.entries ?? []).filter((entry) => entry.draft !== null), [data]);
  const releases = useQuery({
    queryKey: wordingApi.WORDING_RELEASES_KEY,
    queryFn: ({ signal }) => wordingApi.listReleases(signal),
  });
  const nextVersion = Math.max(0, ...(releases.data ?? []).map((release) => release.version)) + 1;

  if (codeOf(error) === "PLATFORM_TWO_FACTOR_REQUIRED") return <PlatformTwoFactorRequired />;

  const toolbar = {
    tab,
    onTab: (next: WordingTab) => navigate(next === "texts" ? WORDING_PATH : WORDING_RELEASES_PATH),
    liveVersion: data?.liveVersion,
    draftCount: drafts.length,
    canPublish,
    // Held until the releases are read, which the dialog names, and while the drafts it lists could not be read again.
    onPublish: releases.isSuccess && !error ? () => setPublishing(true) : undefined,
  };
  const readFailed = !!error && !data && (
    <div role="alert" className="mx-auto max-w-[420px] font-sans">
      <div className="text-body font-semibold text-u-text">{words.readFailed()}</div>
      <p className="mb-3.5 mt-1.5 text-xs">{words.readFailedBody()}</p>
      <Button size="sm" variant="secondary" className="mx-auto" onClick={() => void refetch()}>
        Try again
      </Button>
    </div>
  );

  return (
    <>
      {tab === "texts" ? (
        <WordingTexts
          entries={data?.entries}
          loading={isPending}
          readFailed={readFailed}
          toolbar={toolbar}
          onReview={canPublish ? () => setPublishing(true) : undefined}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <WordingToolbar {...toolbar} />
          <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
            {readFailed ? (
              <div className="py-10 text-center text-u-text3">{readFailed}</div>
            ) : data ? (
              <WordingReleases canMove={canPublish} liveVersion={data.liveVersion} />
            ) : (
              <LinesSkeleton lines={8} />
            )}
          </div>
        </div>
      )}

      {publishing && data && releases.isSuccess && drafts.length > 0 && (
        <PublishWordingDialog
          drafts={drafts}
          liveVersion={data.liveVersion}
          nextVersion={nextVersion}
          onClose={() => setPublishing(false)}
        />
      )}
    </>
  );
}
