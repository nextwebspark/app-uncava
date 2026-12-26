package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.project.constant.OffLimitsMode;
import java.time.LocalDate;

/** The company's own term as the Off-limits dialog edits it. {@code placementRole}: the placement that set it. */
public record OffLimitsTermResponse(OffLimitsMode mode, LocalDate until, boolean coversGroup, String reason,
                                    String placementRole) {}
