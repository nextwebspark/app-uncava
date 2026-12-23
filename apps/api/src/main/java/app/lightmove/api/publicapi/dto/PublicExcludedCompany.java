package app.lightmove.api.publicapi.dto;

import app.lightmove.api.strategy.dto.CompanyRefDto;
import app.lightmove.api.triagecompany.dto.TriageCompanyResponse;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

@Schema(name = "ExcludedCompany", description = "A company to leave out of a position's universe")
public record PublicExcludedCompany(
        @Schema(description = "A declined company's id within the position, which its notes are read by; null for an "
                + "off-limits one", nullable = true) UUID id,
        @Schema(description = "Its id in the market; null for a declined company the market does not hold",
                nullable = true) String apolloAccountId,
        @Schema(description = "Its name", example = "ACWA Power") String name,
        @Schema(description = "Its industry", nullable = true, example = "utilities") String industry,
        @Schema(description = "Its headquarters country", nullable = true, example = "Saudi Arabia") String country
) {

    static PublicExcludedCompany of(CompanyRefDto offLimits) {
        return new PublicExcludedCompany(null, offLimits.apolloAccountId(), offLimits.companyName(),
                offLimits.industry(), offLimits.companyCountry());
    }

    static PublicExcludedCompany of(TriageCompanyResponse declined) {
        return new PublicExcludedCompany(declined.id(), declined.apolloAccountId(), declined.companyName(),
                declined.industry(), declined.companyCountry());
    }
}
