package app.lightmove.api.publicapi.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

/** Who owns a person of the talent pool. */
@Schema(name = "PersonOwner")
@JsonIgnoreProperties(ignoreUnknown = false)
public record PublicPersonOwner(
        @Schema(description = "A staff member's user id; null leaves them unowned", nullable = true)
        UUID ownerUserId
) {}
