package app.lightmove.api.platformwording.dto;

import app.lightmove.api.platformwording.model.WordingRelease;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/** One release with the texts it changed. {@code publishedBy} approved it; each change names who wrote it. */
public record WordingReleaseResponse(
        int version,
        String note,
        String publishedBy,
        Instant publishedAt,
        boolean live,
        List<WordingChangeResponse> changes
) {

    public static WordingReleaseResponse of(WordingRelease release, int liveVersion, Map<String, String> writers) {
        return new WordingReleaseResponse(release.version(), release.note(), release.publishedBy(),
                release.publishedAt(), release.version() == liveVersion,
                release.changes().stream()
                        .map(change -> WordingChangeResponse.of(change, writers.get(change.key())))
                        .toList());
    }
}
