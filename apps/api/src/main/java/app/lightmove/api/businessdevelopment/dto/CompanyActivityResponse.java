package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.businessdevelopment.constant.CompanyContactKind;
import java.time.Instant;
import java.util.UUID;

/** One call, meeting or message with someone at the company: who, how and when, never what was said. */
public record CompanyActivityResponse(UUID personId, String personName, ColleagueResponse colleague,
                                      CompanyContactKind kind, Instant at) {}
