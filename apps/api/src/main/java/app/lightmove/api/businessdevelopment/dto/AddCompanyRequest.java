package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.core.text.service.WebsiteDomain;
import app.lightmove.api.project.constant.CompanyRelationship;
import app.lightmove.api.project.model.CompanyStanding;
import app.lightmove.api.project.model.NewClientDetails;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

/** Either {@code apolloAccountId} names a universe company, resolved server-side, or {@code name} types one in. */
public record AddCompanyRequest(
        @Size(max = 64)
        String apolloAccountId,

        @Size(max = 160, message = "That name is too long")
        String name,

        @Size(max = 160, message = "That website is too long")
        String website,

        @Size(max = 96, message = "That industry is too long")
        String industry,

        @Size(max = 96, message = "That city is too long")
        String city,

        @Size(max = 64, message = "That country is too long")
        String country,

        @NotNull(message = "Choose a status")
        CompanyRelationship relationship,

        LocalDate clientSince,

        UUID ownerUserId,

        @Size(max = 160, message = "That group name is too long")
        String groupName
) {

    public NewClientDetails details() {
        return new NewClientDetails(apolloAccountId, name, WebsiteDomain.of(website), industry, country);
    }

    public CompanyStanding standing() {
        return new CompanyStanding(relationship, clientSince, ownerUserId, groupName);
    }
}
