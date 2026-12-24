package app.lightmove.api.universe.model;

import java.util.List;
import org.springframework.modulith.NamedInterface;

/** The companies asked about, in the order asked, and the keys nothing is known about. */
@NamedInterface(name = "api", propagate = false)
public record CompanyDetails(List<CompanyDetail> companies, List<String> notFound) {}
