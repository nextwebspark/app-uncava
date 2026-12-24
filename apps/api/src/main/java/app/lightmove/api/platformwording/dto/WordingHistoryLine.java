package app.lightmove.api.platformwording.dto;

import app.lightmove.api.platformwording.model.WordingKeyChange;
import java.time.Instant;

/**
 * One release's change of a text, newest first. {@code publishedBy} approved it; a name is null once that account is
 * erased.
 */
public record WordingHistoryLine(
        int version,
        String from,
        String to,
        String note,
        String writtenBy,
        String publishedBy,
        Instant publishedAt
) {

    public static WordingHistoryLine of(WordingKeyChange change) {
        return new WordingHistoryLine(change.version(), change.from(), change.to(), change.note(),
                change.writtenBy(), change.publishedBy(), change.publishedAt());
    }
}
