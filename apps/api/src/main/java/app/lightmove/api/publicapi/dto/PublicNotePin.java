package app.lightmove.api.publicapi.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

/** Whether a note is pinned to the top of its list. */
@Schema(name = "NotePin")
@JsonIgnoreProperties(ignoreUnknown = false)
public record PublicNotePin(
        @Schema(description = "true pins it, false unpins it", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotNull(message = "Say whether it is pinned")
        Boolean pinned
) {}
