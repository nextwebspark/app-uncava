package app.lightmove.api.universe.model;

import java.util.List;
import org.springframework.modulith.NamedInterface;

/** Companies found by what they do, closest first; {@code shortOf} is how many fewer than asked were found. */
@NamedInterface(name = "api", propagate = false)
public record CompaniesByActivity(List<String> searchedFor, List<DiscoveredCompany> companies,
                                  boolean searchedLinkedIn, int shortOf) {}
