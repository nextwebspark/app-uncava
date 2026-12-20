package app.lightmove.api.universe.model;

import app.lightmove.api.companyuniverse.dto.FacetCount;
import app.lightmove.api.companyuniverse.dto.SectorGroup;
import app.lightmove.api.companyuniverse.model.ScopeBreakdown;
import java.util.List;
import org.springframework.modulith.NamedInterface;

/**
 * The vocabulary a market question has to be asked in, with the size of each answer — a tool rather
 * than system-prompt text, so turns that never ask a market question do not carry it.
 */
@NamedInterface(name = "api", propagate = false)
public record MarketShape(List<SectorGroup> sectors, List<ScopeBreakdown> countries,
                          List<FacetCount> marketSegments, List<FacetCount> employeeBands,
                          List<FacetCount> revenueBands) {
}
