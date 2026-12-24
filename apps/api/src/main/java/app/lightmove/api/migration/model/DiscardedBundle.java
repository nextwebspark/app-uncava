package app.lightmove.api.migration.model;

/** What was thrown away with an export: the bundle as it stood, and how many of its records were staged. */
public record DiscardedBundle(HeldBundle held, int stagedRecords) {}
