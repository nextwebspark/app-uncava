package app.lightmove.api.publicapi.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** People of the talent pool to put on a position, as the Candidates page's Add to position does. */
@Schema(name = "PeopleToPosition")
@JsonIgnoreProperties(ignoreUnknown = false)
public record PublicPeopleToPosition(
        @Schema(description = "1 to 100 people's ids", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotEmpty(message = "Name at least one person")
        @Size(max = 100, message = "Add at most 100 people at once")
        List<@NotNull UUID> personIds
) {}
