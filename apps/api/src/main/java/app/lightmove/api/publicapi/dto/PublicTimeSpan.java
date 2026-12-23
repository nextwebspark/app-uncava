package app.lightmove.api.publicapi.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

/** A stretch of time on a calendar. */
@Schema(name = "TimeSpan")
public record PublicTimeSpan(
        @Schema(description = "When it starts") Instant start,
        @Schema(description = "When it ends") Instant end
) {}
