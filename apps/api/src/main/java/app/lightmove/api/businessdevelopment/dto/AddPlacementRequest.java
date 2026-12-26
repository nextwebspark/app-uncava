package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.businessdevelopment.model.PlacementTerms;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

/**
 * An earlier placement: someone picked from the workspace's people ({@code personId}), or a name typed in.
 * {@code addAsNewPerson} answers the possible-duplicate question with "that is somebody else".
 */
public record AddPlacementRequest(
        UUID personId,

        @Size(max = 200, message = "A name must be 200 characters or fewer")
        String personName,

        @NotBlank(message = "A role is required")
        @Size(max = 160, message = "That role is too long")
        String roleTitle,

        @NotNull(message = "Choose the date they started")
        LocalDate startDate,

        @PositiveOrZero(message = "Guarantee months cannot be negative")
        @Max(value = 60, message = "A guarantee is 60 months at most")
        @NotNull(message = "Enter the guarantee in months")
        Integer guaranteeMonths,

        /** Off-limits for sourcing for twelve months from the start date. */
        Boolean setOffLimits,

        Boolean addAsNewPerson
) {

    public boolean isSomebodyElse() {
        return Boolean.TRUE.equals(addAsNewPerson);
    }

    public PlacementTerms terms() {
        return new PlacementTerms(roleTitle, startDate, guaranteeMonths);
    }
}
