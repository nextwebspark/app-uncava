package app.lightmove.api.businessdevelopment.model;

import app.lightmove.api.businessdevelopment.constant.CompanyContactKind;
import java.time.Instant;
import java.util.UUID;

/** One call, meeting or message with someone at a company. {@code colleagueId}: null where nobody is on record for it. */
public record CompanyContactEvent(UUID personId, UUID colleagueId, CompanyContactKind kind, Instant at) {}
