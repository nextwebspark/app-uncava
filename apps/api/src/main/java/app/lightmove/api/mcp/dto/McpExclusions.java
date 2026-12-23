package app.lightmove.api.mcp.dto;

import app.lightmove.api.publicapi.dto.PublicExcludedCompany;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** The companies to leave out of a position's universe, held under the result cap. */
public record McpExclusions(
        @Schema(description = "The companies on the position's off-limits list")
        List<PublicExcludedCompany> offLimits,
        @Schema(description = "How many companies are off limits in all") int offLimitsTotal,
        @Schema(description = "The companies the position declined, in name order")
        List<PublicExcludedCompany> declined,
        @Schema(description = "How many companies the position declined in all") long declinedTotal,
        @Schema(description = "Present when a list was cut short, saying how to read the rest", nullable = true)
        @Nullable String notice
) {

    public int rowCount() {
        return offLimits.size() + declined.size();
    }
}
