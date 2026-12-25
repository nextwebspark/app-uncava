package app.lightmove.api.businessdevelopment.model;

import java.time.Instant;
import java.util.UUID;

public record ColleagueContact(UUID userId, int meetings, Instant lastAt) {}
