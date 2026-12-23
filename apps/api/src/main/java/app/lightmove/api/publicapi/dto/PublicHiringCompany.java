package app.lightmove.api.publicapi.dto;

import app.lightmove.api.common.persona.model.HiringCompanyProfile;
import app.lightmove.api.common.persona.model.HiringPersona;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(name = "HiringCompany", description = "The company a position hires for, as the team recorded it")
public record PublicHiringCompany(
        @Schema(description = "Its name", example = "Kalem Energy") String name,
        @Schema(description = "Its industry", nullable = true, example = "utilities") String industry,
        @Schema(description = "Its headquarters city", nullable = true, example = "Riyadh") String city,
        @Schema(description = "Its headquarters country", nullable = true, example = "Saudi Arabia") String country,
        @Schema(description = "Headcount", nullable = true, example = "4200") Integer employees,
        @Schema(description = "Its website", nullable = true) String website,
        @Schema(description = "What it does", nullable = true) String about,
        @Schema(description = "The sectors it works in; empty when none are recorded") List<String> sectors,
        @Schema(description = "Its competitors; empty when none are recorded") List<String> competitors,
        @Schema(description = "Where it operates; empty when nothing is recorded") List<String> geographies,
        @Schema(description = "What else the team recorded about it for research", nullable = true) String notes
) {

    public static PublicHiringCompany of(HiringCompanyProfile company) {
        HiringPersona persona = company.persona() == null ? HiringPersona.empty() : company.persona();
        return new PublicHiringCompany(company.name(), company.industry(), company.city(), company.country(),
                company.employees(), company.website(), persona.summary(), persona.sectors(), persona.competitors(),
                persona.geographies(), persona.notes());
    }
}
