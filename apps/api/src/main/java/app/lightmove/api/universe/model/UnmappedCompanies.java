package app.lightmove.api.universe.model;

import java.util.List;
import org.springframework.modulith.NamedInterface;

/** The mandate's universe companies with nobody mapped at them, and how many there are in all. */
@NamedInterface(name = "api", propagate = false)
public record UnmappedCompanies(long unmapped, long inUniverse, List<String> companyNames) {}
