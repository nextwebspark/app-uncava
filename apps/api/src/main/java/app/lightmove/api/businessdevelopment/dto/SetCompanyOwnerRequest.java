package app.lightmove.api.businessdevelopment.dto;

import java.util.UUID;

/** Who keeps the relationship; null leaves it with nobody. */
public record SetCompanyOwnerRequest(UUID ownerUserId) {
}
