package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.project.constant.CompanyRelationship;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** One company on the Companies page. Everything about contact is read off its people's own history. */
public record CompanyRowResponse(
        UUID id,
        String name,
        String logoUrl,
        String industry,
        String city,
        String country,
        String domain,
        /** The universe company it was picked as; null for one typed in by hand. */
        String apolloAccountId,
        String groupName,
        CompanyRelationship relationship,
        LocalDate clientSince,
        ColleagueResponse owner,
        /** A few of them, for the row; {@code decisionMakerCount} is how many there are. */
        List<String> decisionMakerNames,
        int decisionMakerCount,
        /** Null when nobody has been in touch with anyone there. */
        LastContactResponse lastContact,
        /** In touch once, and not for ninety days. */
        boolean goneQuiet,
        int meetingsInYear,
        /** Null when its people may be sourced. */
        OffLimitsResponse offLimits,
        Instant archivedAt
) {}
