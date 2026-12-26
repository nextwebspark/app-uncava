package app.lightmove.api.businessdevelopment.model;

import java.time.LocalDate;

public record PlacementTerms(String roleTitle, LocalDate startDate, int guaranteeMonths) {}
