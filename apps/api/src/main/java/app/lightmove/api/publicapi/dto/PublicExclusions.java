package app.lightmove.api.publicapi.dto;

import app.lightmove.api.universe.model.MandateExclusions;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(name = "Exclusions", description = "The companies to leave out of a position's universe")
public record PublicExclusions(
        @Schema(description = "The companies on the position's off-limits list") List<PublicExcludedCompany> offLimits,
        @Schema(description = "The companies the position declined, in name order, up to 500")
        List<PublicExcludedCompany> declined,
        @Schema(description = "How many companies the position declined in all", example = "12") long declinedTotal
) {

    public static PublicExclusions of(MandateExclusions exclusions) {
        return new PublicExclusions(exclusions.offLimits().stream().map(PublicExcludedCompany::of).toList(),
                exclusions.declined().stream().map(PublicExcludedCompany::of).toList(), exclusions.declinedTotal());
    }

    public int rowCount() {
        return offLimits.size() + declined.size();
    }
}
