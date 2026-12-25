package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.businessdevelopment.model.RunningOffLimits;
import java.time.LocalDate;

/**
 * Off-limits for sourcing today; never about pitching. {@code until} is null while it lasts as long as a live search.
 * {@code groupCompanyName}: the company of the same group whose term covers this one, null when it is its own.
 */
public record OffLimitsResponse(LocalDate until, boolean endingSoon, String groupCompanyName) {

    public static OffLimitsResponse of(RunningOffLimits running) {
        return running == null ? null
                : new OffLimitsResponse(running.until(), running.endingSoon(), running.groupCompanyName());
    }
}
