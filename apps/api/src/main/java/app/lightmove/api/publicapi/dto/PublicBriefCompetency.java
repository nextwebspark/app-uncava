package app.lightmove.api.publicapi.dto;

import app.lightmove.api.position.model.BriefCompetency;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "BriefCompetency", description = "One competency a position's executives are assessed on")
public record PublicBriefCompetency(
        @Schema(description = "Which half of the assessment it belongs to",
                allowableValues = {"technical", "behavioural"}) String panel,
        @Schema(description = "The competency", example = "Capital markets") String name,
        @Schema(description = "What it measures", nullable = true) String description,
        @Schema(description = "Its weight within its half, out of 100", example = "30") int weight
) {

    public static PublicBriefCompetency of(BriefCompetency competency) {
        return new PublicBriefCompetency(competency.panel().value(), competency.name(), competency.description(),
                competency.weight());
    }
}
