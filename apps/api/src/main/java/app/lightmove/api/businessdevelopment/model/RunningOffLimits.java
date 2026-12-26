package app.lightmove.api.businessdevelopment.model;

import java.time.LocalDate;
import java.util.UUID;

/**
 * A company whose people may not be sourced today. {@code until} is null while it lasts as long as a live search does.
 * {@code groupCompanyName} names the company whose term covers this one through their group; null when it is its own.
 */
public record RunningOffLimits(UUID companyId, LocalDate until, boolean endingSoon, UUID termCompanyId,
                               String groupCompanyName) {}
