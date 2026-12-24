import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button, FormError, LinesSkeleton } from "../../../../components/ui";
import { cn } from "../../../../lib/cn";
import { formatInstantDate } from "../../../../lib/datetime/format";
import { messageFor } from "../../../../lib/errorCodes";
import { useWording } from "../../../../lib/wording/useWording";
import * as wordingApi from "../api/wordingApi";
import { platformWording } from "../wording";
import { ChangeLines } from "./ChangeLines";
import { MoveReleaseDialog } from "./MoveReleaseDialog";
import { WordingPill } from "./WordingPill";

/** Every release with its changes, newest first, and the way back to an earlier one. */
export function WordingReleases({ canMove, liveVersion }: { canMove: boolean; liveVersion: number }) {
  const words = useWording(platformWording, ["noReleaseChanges"]);
  const [selected, setSelected] = useState<number | null>(null);
  const [moving, setMoving] = useState<number | null>(null);
  const releases = useQuery({
    queryKey: wordingApi.WORDING_RELEASES_KEY,
    queryFn: ({ signal }) => wordingApi.listReleases(signal),
  });
  const version = selected ?? liveVersion;
  const release = useQuery({
    queryKey: wordingApi.WORDING_RELEASE_KEY(version),
    queryFn: ({ signal }) => wordingApi.getRelease(version, signal),
  });
  const entries = useQuery({ queryKey: wordingApi.WORDING_ENTRIES_KEY, queryFn: ({ signal }) => wordingApi.listEntries(signal) });
  const whereOf = (key: string) => {
    const entry = entries.data?.entries.find((candidate) => candidate.key === key);
    return entry ? `${entry.page} › ${entry.area}` : key;
  };

  if (releases.isPending) return <LinesSkeleton lines={6} />;
  if (releases.isError) return <FormError message={messageFor(releases.error)} />;

  return (
    <div className="flex flex-wrap items-start gap-5">
      <ul className="min-w-0 flex-[1_1_380px] overflow-hidden rounded-lg border border-u-border-strong">
        {releases.data.map((summary) => (
          <li
            key={summary.version}
            className={cn(
              "border-b border-l-2 border-b-u-border px-4 py-3.5 last:border-b-0",
              summary.version === version ? "border-l-u-accent bg-u-sunken" : "border-l-transparent",
            )}
          >
            <button type="button" aria-pressed={summary.version === version} onClick={() => setSelected(summary.version)} className="block w-full text-left">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-u-num text-body font-medium">Release {summary.version}</span>
                {summary.live && <WordingPill tone="edited">Live</WordingPill>}
                <span className="text-xs text-u-text3">
                  {summary.changeCount ? `${summary.changeCount} ${summary.changeCount === 1 ? "change" : "changes"}` : "Shipped wording"}
                </span>
              </span>
              <span className="mt-1 block text-body text-u-text">{summary.note}</span>
              <span className="mt-0.5 block text-xs text-u-text3">
                {formatInstantDate(summary.publishedAt)} · {publishedByLine(summary.publishedBy)}
              </span>
            </button>
            {canMove && !summary.live && (
              <Button size="xs" variant="secondary" className="mt-2.5" onClick={() => setMoving(summary.version)}>
                {summary.version < liveVersion ? `Roll back to release ${summary.version}` : `Put release ${summary.version} live`}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <section aria-label="Release changes" className="min-w-0 flex-[1.4_1_420px] rounded-lg border border-u-border bg-u-sunken p-4">
        <h2 className="text-body font-semibold">
          Release {version}
          {version === liveVersion ? " · live" : ""}
        </h2>
        {release.isPending ? (
          <LinesSkeleton lines={3} />
        ) : release.isError ? (
          <FormError message={messageFor(release.error)} />
        ) : (
          <>
            <p className="mb-3.5 mt-1 text-xs text-u-text3">
              {release.data.note} · {formatInstantDate(release.data.publishedAt)} ·{" "}
              {publishedByLine(release.data.publishedBy)}
            </p>
            {release.data.changes.length === 0 && <p className="text-body text-u-text3">{words.noReleaseChanges()}</p>}
            {release.data.changes.map((change) => (
              <ChangeLines
                key={change.key}
                where={whereOf(change.key)}
                textKey={change.key}
                from={change.from}
                to={change.to}
                meta={change.writtenBy ? `Written by ${change.writtenBy}` : undefined}
              />
            ))}
          </>
        )}
      </section>
      {moving !== null && <MoveReleaseDialog version={moving} liveVersion={liveVersion} onClose={() => setMoving(null)} />}
    </div>
  );
}

function publishedByLine(name: string | null): string {
  return name ? `Published by ${name}` : "Shipped";
}
