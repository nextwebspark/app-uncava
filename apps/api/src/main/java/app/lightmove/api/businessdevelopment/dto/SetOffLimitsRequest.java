package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.project.constant.OffLimitsMode;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/** The Off-limits dialog. It speaks of sourcing alone: nothing here keeps anyone from pitching to the company. */
public record SetOffLimitsRequest(
        @NotNull(message = "Choose whether it is off-limits")
        OffLimitsMode mode,

        /** Required when {@code mode} is UNTIL, and ignored otherwise. */
        LocalDate until,

        Boolean coversGroup,

        @Size(max = 500, message = "Keep the reason under 500 characters")
        String reason
) {

    public boolean forWholeGroup() {
        return Boolean.TRUE.equals(coversGroup);
    }
}
