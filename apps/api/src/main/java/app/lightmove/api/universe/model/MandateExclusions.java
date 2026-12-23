package app.lightmove.api.universe.model;

import app.lightmove.api.strategy.dto.CompanyRefDto;
import app.lightmove.api.triagecompany.dto.TriageCompanyResponse;
import java.util.List;
import org.springframework.modulith.NamedInterface;

/** The companies to leave out of a mandate's universe; {@code declinedTotal} tells a cut list from a whole one. */
@NamedInterface(name = "api", propagate = false)
public record MandateExclusions(List<CompanyRefDto> offLimits, List<TriageCompanyResponse> declined,
                                long declinedTotal) {}
