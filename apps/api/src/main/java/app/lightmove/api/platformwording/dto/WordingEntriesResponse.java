package app.lightmove.api.platformwording.dto;

import java.util.List;

/**
 * Every editable text, and the release that serves now. {@code otherApprovers}: how many people besides the reader can
 * approve what they write; at 0 their drafts can go nowhere.
 */
public record WordingEntriesResponse(int liveVersion, int otherApprovers, List<WordingEntryResponse> entries) {
}
