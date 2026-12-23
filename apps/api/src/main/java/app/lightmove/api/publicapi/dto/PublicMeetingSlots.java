package app.lightmove.api.publicapi.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.List;

/** The free times on the caller's own calendar, within their working hours, over the days asked for. */
@Schema(name = "MeetingSlots")
public record PublicMeetingSlots(
        @Schema(description = "The calendar's time zone, such as Asia/Dubai") String timeZone,
        @Schema(description = "The first day shown") LocalDate from,
        @Schema(description = "How many days are shown") int days,
        @Schema(description = "The last day a call may be booked on") LocalDate latestDate,
        @Schema(description = "Free stretches inside working hours, soonest first") List<PublicTimeSpan> free,
        @Schema(description = "The shortest call, in minutes") int minMinutes,
        @Schema(description = "The longest call, in minutes") int maxMinutes,
        @Schema(description = "true when the caller's Zoom account can carry the call") boolean zoomOffered
) {}
