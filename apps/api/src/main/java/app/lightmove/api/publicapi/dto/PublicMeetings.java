package app.lightmove.api.publicapi.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

/** An executive's meetings: the coming ones soonest first, then the latest past ones. */
@Schema(name = "Meetings")
public record PublicMeetings(
        @Schema(description = "Meetings not yet over, soonest first") List<PublicMeeting> upcoming,
        @Schema(description = "The latest 20 past meetings, newest first") List<PublicMeeting> past
) {}
