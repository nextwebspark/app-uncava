package app.lightmove.api.businessdevelopment.dto;

import java.time.Instant;

/** A colleague who has been in touch with someone at the company. */
public record CompanyColleagueResponse(ColleagueResponse colleague, int meetings, Instant lastContactAt) {}
