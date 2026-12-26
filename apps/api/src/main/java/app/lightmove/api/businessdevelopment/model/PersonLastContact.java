package app.lightmove.api.businessdevelopment.model;

import app.lightmove.api.businessdevelopment.constant.CompanyContactKind;
import java.time.Instant;
import java.util.UUID;

public record PersonLastContact(UUID personId, CompanyContactKind kind, Instant at) {}
