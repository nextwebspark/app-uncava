package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.businessdevelopment.constant.CompanyContactKind;
import java.time.Instant;

public record LastContactResponse(CompanyContactKind kind, Instant at) {}
