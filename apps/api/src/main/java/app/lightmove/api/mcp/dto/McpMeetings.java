package app.lightmove.api.mcp.dto;

import app.lightmove.api.publicapi.dto.PublicMeeting;
import app.lightmove.api.publicapi.dto.PublicMeetings;
import java.util.List;

/**
 * An executive's meetings as a model reads them: a title may come from an outside calendar's invite, so it is held to a
 * line, as every free text is.
 */
public record McpMeetings(List<PublicMeeting> upcoming, List<PublicMeeting> past) {

    public static McpMeetings of(PublicMeetings meetings) {
        return new McpMeetings(meetings.upcoming().stream().map(McpMeetings::capped).toList(),
                meetings.past().stream().map(McpMeetings::capped).toList());
    }

    public int size() {
        return upcoming.size() + past.size();
    }

    private static PublicMeeting capped(PublicMeeting meeting) {
        return new PublicMeeting(meeting.id(), McpFreeText.capped(meeting.title(), McpFreeText.MAX_LINE),
                meeting.startsAt(), meeting.endsAt(), meeting.ownerUserId(), meeting.ownerName(), meeting.joinUrl(),
                meeting.videoProvider(), meeting.bookedInUncava(), meeting.changeable());
    }
}
