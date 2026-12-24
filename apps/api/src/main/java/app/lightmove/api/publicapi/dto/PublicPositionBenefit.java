package app.lightmove.api.publicapi.dto;

import app.lightmove.api.common.constant.BenefitFrequency;
import app.lightmove.api.position.dto.BenefitDto;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "PositionBenefit", description = "One allowance or benefit a position offers")
public record PublicPositionBenefit(
        @Schema(description = "The benefit", example = "Housing allowance") String name,
        @Schema(description = "Its amount; null when it is offered without a figure", nullable = true,
                example = "240000") Long amount,
        @Schema(description = "The period the amount is quoted over") BenefitFrequency frequency
) {

    public static PublicPositionBenefit of(BenefitDto benefit) {
        return new PublicPositionBenefit(benefit.name(), benefit.amount(), benefit.frequency());
    }
}
