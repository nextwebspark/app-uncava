package app.lightmove.api.universe.service;

import app.lightmove.api.triagecompany.model.CapturedCompanyDetails;
import java.util.Map;

/**
 * The LinkedIn pages the caller has already researched, by slug: what lets a company found only there be read or
 * proposed again. A door with no such memory passes {@link #NONE}.
 */
@FunctionalInterface
public interface ResearchedPages {

    ResearchedPages NONE = Map::of;

    Map<String, CapturedCompanyDetails> bySlug();
}
