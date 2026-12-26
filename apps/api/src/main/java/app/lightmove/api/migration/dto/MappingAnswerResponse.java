package app.lightmove.api.migration.dto;

import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * A source value's answer: proposed while {@code decidedAt} is null, then an operator's. {@code targetDetail} is a
 * status's reason, a member's id or a tag's label; {@code left} is an answer the dry run waits on.
 */
public record MappingAnswerResponse(
        @Nullable String target,
        @Nullable String targetDetail,
        boolean matchedByEmail,
        boolean left,
        @Nullable String decidedByName,
        @Nullable Instant decidedAt
) {
}
