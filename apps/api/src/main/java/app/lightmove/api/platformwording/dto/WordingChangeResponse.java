package app.lightmove.api.platformwording.dto;

import app.lightmove.api.platformwording.model.WordingChange;

/** One text a release changed. {@code writtenBy} is null for a release older than approvals, or an erased account. */
public record WordingChangeResponse(String key, String from, String to, String writtenBy) {

    public static WordingChangeResponse of(WordingChange change, String writtenBy) {
        return new WordingChangeResponse(change.key(), change.from(), change.to(), writtenBy);
    }
}
