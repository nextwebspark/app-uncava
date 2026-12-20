package app.lightmove.api.universe.model;

import java.util.List;
import org.springframework.modulith.NamedInterface;

/** One stage of the mandate: how many companies it holds, and the first of them in name order. */
@NamedInterface(name = "api", propagate = false)
public record MandateCompanies(String stage, long total, List<CompanyDetail> companies) {}
