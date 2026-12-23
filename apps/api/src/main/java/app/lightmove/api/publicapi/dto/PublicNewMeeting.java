package app.lightmove.api.publicapi.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/** A call to book with an executive, from the caller's own calendar. */
@Schema(name = "NewMeeting")
@JsonIgnoreProperties(ignoreUnknown = false)
public record PublicNewMeeting(
        @Schema(description = "When it starts", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull(message = "A start time is required")
        Instant startsAt,
        @Schema(description = "How long it is, in minutes", minimum = "5", maximum = "480",
                requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull(message = "A length is required")
        @Min(value = 5, message = "A call is 5 to 480 minutes")
        @Max(value = 480, message = "A call is 5 to 480 minutes")
        Integer minutes,
        @Schema(description = "google_meet, microsoft_teams, zoom or none", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull(message = "Say which video service, or none")
        @Pattern(regexp = "google_meet|microsoft_teams|zoom|none",
                message = "The video is google_meet, microsoft_teams, zoom or none")
        String video,
        @Schema(description = "The invite's title", maxLength = 200, requiredMode = Schema.RequiredMode.REQUIRED)
        @NotBlank(message = "A title is required")
        @Size(max = 200, message = "A title is at most 200 characters")
        String title,
        @Schema(description = "Which of the executive's addresses on file the invite goes to; the first on file "
                + "when absent", maxLength = 320)
        @Size(max = 320, message = "That address is too long")
        String inviteAddress
) {}
