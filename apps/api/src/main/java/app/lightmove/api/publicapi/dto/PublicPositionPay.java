package app.lightmove.api.publicapi.dto;

import app.lightmove.api.common.constant.BaseSalaryMode;
import app.lightmove.api.common.constant.BonusBasis;
import app.lightmove.api.common.constant.IncentiveType;
import app.lightmove.api.position.dto.CompensationDto;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.util.List;

@Schema(name = "PositionPay", description = "The pay a position offers, as its brief states it; a figure not set is null")
public record PublicPositionPay(
        @Schema(description = "ISO 4217 currency of every amount", nullable = true, example = "SAR") String currency,
        @Schema(description = "The base salary band's floor", nullable = true, example = "1200000") Long salaryMin,
        @Schema(description = "The base salary band's ceiling", nullable = true, example = "1500000") Long salaryMax,
        @Schema(description = "The period the salary band is quoted over", nullable = true) BaseSalaryMode salaryPeriod,
        @Schema(description = "The target bonus, read against bonusBasis", nullable = true, example = "40")
        BigDecimal bonus,
        @Schema(description = "What the bonus figure is a share of, or FIXED_AMOUNT for money", nullable = true)
        BonusBasis bonusBasis,
        @Schema(description = "The long-term incentive offered", nullable = true) IncentiveType incentiveType,
        @Schema(description = "The incentive's amount", nullable = true, example = "500000") Long incentiveAmount,
        @Schema(description = "How the incentive vests", nullable = true, example = "Over 3 years") String incentiveVesting,
        @Schema(description = "The allowances and benefits offered") List<PublicPositionBenefit> benefits
) {

    public static PublicPositionPay of(CompensationDto pay) {
        return new PublicPositionPay(pay.currency(), pay.salaryMin(), pay.salaryMax(), pay.baseSalaryMode(),
                pay.bonusValue(), pay.bonusBasis(), pay.incentiveType(), pay.incentiveAmount(),
                pay.incentiveVesting(), pay.benefits().stream().map(PublicPositionBenefit::of).toList());
    }
}
