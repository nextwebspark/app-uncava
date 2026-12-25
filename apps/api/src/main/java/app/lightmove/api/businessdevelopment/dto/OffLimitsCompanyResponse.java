package app.lightmove.api.businessdevelopment.dto;

import java.util.UUID;

/** A company Strategy and Find executives flag: matched on its universe id, or on its website where it has none. */
public record OffLimitsCompanyResponse(UUID companyId, String companyName, String apolloAccountId, String domain,
                                       OffLimitsResponse offLimits) {}
