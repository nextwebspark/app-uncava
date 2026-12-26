package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.core.text.service.WebsiteDomain;
import app.lightmove.api.project.constant.CompanyRelationship;
import app.lightmove.api.project.model.CompanyBasics;
import app.lightmove.api.project.model.CompanyStanding;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

/** The company, whole: the panel sends every field with whichever section was edited, so an empty one is cleared. */
public record EditCompanyRequest(
        @NotBlank(message = "A name is required")
        @Size(max = 160, message = "That name is too long")
        String name,

        @Size(max = 96, message = "That industry is too long")
        String industry,

        @Size(max = 96, message = "That city is too long")
        String city,

        /** This and {@code website}: kept only for a company typed in by hand. */
        @Size(max = 64, message = "That country is too long")
        String country,

        @Size(max = 160, message = "That website is too long")
        String website,

        @NotNull(message = "Choose a status")
        CompanyRelationship relationship,

        LocalDate clientSince,

        UUID ownerUserId,

        @Size(max = 160, message = "That group name is too long")
        String groupName
) {

    public CompanyBasics basics() {
        String domain = WebsiteDomain.of(website);
        return new CompanyBasics(name, orBlank(industry), orBlank(city), orBlank(country), orBlank(domain));
    }

    private static String orBlank(String value) {
        return value == null ? "" : value;
    }

    public CompanyStanding standing() {
        return new CompanyStanding(relationship, clientSince, ownerUserId, groupName);
    }
}
