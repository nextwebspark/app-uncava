package app.lightmove.api.universe.model;

import app.lightmove.api.companyuniverse.model.CompanyRow;
import org.springframework.modulith.NamedInterface;

/**
 * One market company as the model sees it — narrower than {@code CompanyRow}, since every field costs context and money.
 * The account id is the key a later proposal files by; {@code mandateStage} is null when this mandate has not filed it.
 */
@NamedInterface(name = "api", propagate = false)
public record MarketCompanySummary(String apolloAccountId, String companyName, String industry,
                                   String country, String city, Integer employees,
                                   Integer foundedYear, String website, String mandateStage) {

    public static MarketCompanySummary of(CompanyRow row) {
        return new MarketCompanySummary(row.apolloAccountId(), row.companyName(), row.industry(),
                row.companyCountry(), row.companyCity(), row.numEmployees(), row.foundedYear(),
                row.website(), null);
    }

    MarketCompanySummary inMandateAs(String stageToken) {
        return new MarketCompanySummary(apolloAccountId, companyName, industry, country, city, employees,
                foundedYear, website, stageToken);
    }
}
