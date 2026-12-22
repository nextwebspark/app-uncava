package app.lightmove.api.universe.model;

import java.util.List;
import org.springframework.modulith.NamedInterface;

/** One company a name could mean, as the consultant would tell it apart. */
@NamedInterface(name = "api", propagate = false)
public record CompanyProfile(String apolloAccountId, String linkedinSlug, String companyName, String industry,
                             String country, String city, Integer employees, String about, List<String> niche,
                             String mandateStage) {

    public CompanyProfile inMandateAs(String stageToken) {
        return new CompanyProfile(apolloAccountId, linkedinSlug, companyName, industry, country, city, employees,
                about, niche, stageToken);
    }
}
