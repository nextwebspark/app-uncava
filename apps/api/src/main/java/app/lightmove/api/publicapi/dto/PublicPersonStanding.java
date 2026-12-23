package app.lightmove.api.publicapi.dto;

import app.lightmove.api.candidate.dto.PersonRecordResponse;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import java.util.UUID;

/** The team's own facts about a person of the talent pool: who owns them, whether they may be approached, their tags. */
@Schema(name = "PersonStanding")
public record PublicPersonStanding(
        @Schema(description = "The person's id, an executive's personId") UUID personId,
        @Schema(description = "The staff member who owns them", nullable = true) UUID ownerUserId,
        @Schema(description = "true when they are marked do not contact") boolean doNotContact,
        @Schema(description = "The ids of the tags they hold") List<UUID> tagIds
) {

    public static PublicPersonStanding of(PersonRecordResponse person) {
        return new PublicPersonStanding(person.personId(), person.ownerUserId(), person.doNotContact() != null,
                person.tagIds() == null ? List.of() : person.tagIds());
    }
}
