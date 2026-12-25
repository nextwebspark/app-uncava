package app.lightmove.api.businessdevelopment.dto;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Someone placed at the company. {@code personName} is null once the person is erased, {@code roleTitle} when the
 * placement came from a position the caller is not on.
 */
public record PlacementResponse(UUID id, UUID personId, String personName, String roleTitle, LocalDate startDate,
                                int guaranteeMonths, LocalDate guaranteeUntil, UUID projectId) {}
