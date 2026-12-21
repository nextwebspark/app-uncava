package app.lightmove.api.universe.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/**
 * The mandate's universe companies with nobody mapped at them, and how many there are in all. {@code offLimits}
 * names those among them the position's off-limits list now bars.
 */
public record UnmappedCompanies(long unmapped, long inUniverse, List<String> companyNames,
                                @JsonInclude(JsonInclude.Include.NON_EMPTY) List<String> offLimits) {}
