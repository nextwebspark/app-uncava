package app.lightmove.api.publicapi.dto;

import app.lightmove.api.outreach.dto.MeetingResponse;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.UUID;

/** One meeting with an executive on a teammate's calendar. Never its attendees' addresses. */
@Schema(name = "Meeting")
public record PublicMeeting(
        @Schema(description = "The meeting's id") UUID id,
        @Schema(description = "Its title on the calendar") String title,
        @Schema(description = "When it starts") Instant startsAt,
        @Schema(description = "When it ends") Instant endsAt,
        @Schema(description = "Whose calendar holds it: a staff member's user id") UUID ownerUserId,
        @Schema(description = "Their name") String ownerName,
        @Schema(description = "The link to join it", nullable = true) String joinUrl,
        @Schema(description = "The video service it is on, such as google_meet", nullable = true) String videoProvider,
        @Schema(description = "true when it was booked in Uncava") boolean bookedInUncava,
        @Schema(description = "true when this caller may move or cancel it: booked in Uncava on their own calendar, "
                + "and not yet begun") boolean changeable
) {

    public static PublicMeeting of(MeetingResponse meeting) {
        return new PublicMeeting(meeting.id(), meeting.title(), meeting.startsAt(), meeting.endsAt(),
                meeting.ownerUserId(), meeting.ownerName(), meeting.joinUrl(), meeting.videoProvider(),
                meeting.bookedInUncava(), meeting.editable());
    }
}
