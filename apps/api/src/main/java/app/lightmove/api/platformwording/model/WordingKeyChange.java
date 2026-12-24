package app.lightmove.api.platformwording.model;

import java.time.Instant;

/** One release's change of one text, with who wrote it and who approved it by publishing. */
public record WordingKeyChange(
        int version,
        String from,
        String to,
        String note,
        String writtenBy,
        String publishedBy,
        Instant publishedAt
) {
}
