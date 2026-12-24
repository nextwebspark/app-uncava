package app.lightmove.api.publicapi.dto;

import app.lightmove.api.common.constant.CriterionMode;
import app.lightmove.api.position.model.BriefCriterion;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "BriefCriterion", description = "One selection criterion of a position's brief")
public record PublicBriefCriterion(
        @Schema(description = "What is asked for", example = "Has led an IPO") String text,
        @Schema(description = "REQUIRED narrows the field; PREFERRED breaks ties") CriterionMode mode
) {

    public static PublicBriefCriterion of(BriefCriterion criterion) {
        return new PublicBriefCriterion(criterion.text(), criterion.mode());
    }
}
