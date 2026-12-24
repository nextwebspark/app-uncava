package app.lightmove.api.publicapi.dto;

import app.lightmove.api.common.persona.model.HiringCompanyProfile;
import app.lightmove.api.common.persona.model.HiringPersona;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "HiringFirm", description = "The firm behind the hiring company")
public record PublicHiringFirm(
        @Schema(description = "Its name", example = "Kalem Group") String name,
        @Schema(description = "What it does", nullable = true) String about,
        @Schema(description = "Its headquarters city; a parent group's alone", nullable = true) String city,
        @Schema(description = "Its headquarters country; a parent group's alone", nullable = true) String country,
        @Schema(description = "Headcount; a parent group's alone", nullable = true) Integer employees,
        @Schema(description = "Its website; a parent group's alone", nullable = true) String website,
        @Schema(description = "What else was recorded about it; a parent group's alone", nullable = true) String notes
) {

    static PublicHiringFirm agency(HiringCompanyProfile agency) {
        return new PublicHiringFirm(agency.name(), personaOf(agency).summary(), null, null, null, null, null);
    }

    static PublicHiringFirm parent(HiringCompanyProfile group) {
        return new PublicHiringFirm(group.name(), personaOf(group).summary(), group.city(), group.country(),
                group.employees(), group.website(), personaOf(group).notes());
    }

    private static HiringPersona personaOf(HiringCompanyProfile company) {
        return company.persona() == null ? HiringPersona.empty() : company.persona();
    }
}
