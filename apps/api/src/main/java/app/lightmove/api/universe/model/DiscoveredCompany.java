package app.lightmove.api.universe.model;

import java.util.List;
import org.springframework.modulith.NamedInterface;

/** A company found by who it is like or what it does; its account id, else its slug, goes to proposeCompanies. */
@NamedInterface(name = "api", propagate = false)
public record DiscoveredCompany(String apolloAccountId, String linkedinSlug, String companyName, String industry,
                                String country, String city, Integer employees, List<String> sharedNiche,
                                String mandateStage) {

    public DiscoveredCompany inMandateAs(String stageToken) {
        return new DiscoveredCompany(apolloAccountId, linkedinSlug, companyName, industry, country, city, employees,
                sharedNiche, stageToken);
    }
}
