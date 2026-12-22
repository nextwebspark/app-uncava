package app.lightmove.api.universe.model;

import java.util.List;
import org.springframework.modulith.NamedInterface;

/** The answer to one name lookup. {@code note} says why nothing was looked up, when nothing was. */
@NamedInterface(name = "api", propagate = false)
public record NamedCompanies(List<NamedCompanyFinding> companies, String note) {}
