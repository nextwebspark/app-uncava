package app.lightmove.api.publicapi.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;

/** Why a person is to be marked do not contact. Clearing the mark is never done through the API. */
@Schema(name = "DoNotContact")
@JsonIgnoreProperties(ignoreUnknown = false)
public record PublicDoNotContact(
        @Schema(description = "Why, such as Asked not to be approached", maxLength = 500, nullable = true)
        @Size(max = 500, message = "Keep the reason to 500 characters")
        String reason
) {}
