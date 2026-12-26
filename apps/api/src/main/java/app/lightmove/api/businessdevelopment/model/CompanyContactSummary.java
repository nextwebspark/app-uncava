package app.lightmove.api.businessdevelopment.model;

import app.lightmove.api.businessdevelopment.constant.CompanyContactKind;
import java.time.Instant;
import java.util.UUID;

public record CompanyContactSummary(UUID companyId, CompanyContactKind lastKind, Instant lastAt,
                                    int meetingsInYear) {}
