package app.lightmove.api.platformwording.model;

import java.time.Instant;
import java.util.UUID;

/**
 * One saved, unpublished edit. A null {@code text} puts the shipped text back; {@code writerId} saved it last and
 * {@code updatedBy} is their name, both null for an erased account.
 */
public record WordingDraft(
        String key,
        String text,
        String shippedSha256,
        String note,
        UUID writerId,
        String updatedBy,
        Instant updatedAt
) {
}
