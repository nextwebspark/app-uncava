package app.lightmove.api.publicapi.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;

/** A booked call's new time. */
@Schema(name = "MeetingMove")
@JsonIgnoreProperties(ignoreUnknown = false)
public record PublicMeetingMove(
        @Schema(description = "When it now starts", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull(message = "A start time is required")
        Instant startsAt,
        @Schema(description = "How long it now is, in minutes", minimum = "5", maximum = "480",
                requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull(message = "A length is required")
        @Min(value = 5, message = "A call is 5 to 480 minutes")
        @Max(value = 480, message = "A call is 5 to 480 minutes")
        Integer minutes
) {}
