package app.lightmove.api.universe.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/** One company a name could mean, as the consultant would tell it apart. */
public record CompanyProfile(String apolloAccountId, String linkedinSlug, String companyName, String industry,
                             String country, String city, Integer employees, String about, List<String> niche,
                             String mandateStage, @JsonInclude(JsonInclude.Include.NON_DEFAULT) boolean offLimits) {

    public CompanyProfile inMandateAs(String stageToken) {
        return new CompanyProfile(apolloAccountId, linkedinSlug, companyName, industry, country, city, employees,
                about, niche, stageToken, offLimits);
    }

    public CompanyProfile asOffLimits() {
        return new CompanyProfile(apolloAccountId, linkedinSlug, companyName, industry, country, city, employees,
                about, niche, mandateStage, true);
    }
}
