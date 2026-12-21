package app.lightmove.api.strategy.model;

import java.util.List;

/**
 * One filtered read's criteria over the universe: an empty list is no constraint, a non-null range overrides its
 * band list. {@code triagedExclusion} is the Strategy search's alone — bulk writes dedupe themselves and count
 * "already there".
 */
public record CompanyScope(List<String> industries, List<String> keywords,
                           List<String> marketSegments, List<String> countries,
                           List<String> employeeBands, List<String> revenueBands,
                           NumericRange employeeRange, NumericRange revenueRange,
                           List<String> offLimitsAccountIds, CompanyExclusion triagedExclusion,
                           String nameQuery) {

    public CompanyScope {
        nameQuery = nameQuery == null || nameQuery.isBlank() ? null : nameQuery.trim();
    }

    /** The same criteria with no company barred, to count what an off-limits list left out. */
    public CompanyScope withoutOffLimits() {
        return new CompanyScope(industries, keywords, marketSegments, countries, employeeBands, revenueBands,
                employeeRange, revenueRange, List.of(), triagedExclusion, nameQuery);
    }

    public static CompanyScope unfiltered() {
        return new CompanyScope(List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
                null, null, List.of(), CompanyExclusion.NONE, null);
    }
}
