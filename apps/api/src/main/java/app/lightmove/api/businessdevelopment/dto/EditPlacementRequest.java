package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.businessdevelopment.model.PlacementTerms;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record EditPlacementRequest(
        @NotBlank(message = "A role is required")
        @Size(max = 160, message = "That role is too long")
        String roleTitle,

        @NotNull(message = "Choose the date they started")
        LocalDate startDate,

        @PositiveOrZero(message = "Guarantee months cannot be negative")
        @Max(value = 60, message = "A guarantee is 60 months at most")
        @NotNull(message = "Enter the guarantee in months")
        Integer guaranteeMonths
) {

    public PlacementTerms terms() {
        return new PlacementTerms(roleTitle, startDate, guaranteeMonths);
    }
}
