package app.lightmove.api.publicapi.dto;

import app.lightmove.api.candidate.dto.MapPeopleToPositionResponse;
import io.swagger.v3.oas.annotations.media.Schema;

/** What became of the people named: added, already on the position, or left out by the workspace's own rules. */
@Schema(name = "PeopleAdded")
public record PublicPeopleAdded(
        @Schema(description = "How many were added") int added,
        @Schema(description = "How many the position already held, kept as they were") int alreadyIn,
        @Schema(description = "How many the workspace's suppression list left out") int suppressed,
        @Schema(description = "How many were left out because their processing is restricted") int restricted
) {

    public static PublicPeopleAdded of(MapPeopleToPositionResponse mapped) {
        return new PublicPeopleAdded(mapped.added(), mapped.alreadyIn(), mapped.suppressed(), mapped.restricted());
    }
}
