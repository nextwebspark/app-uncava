package app.lightmove.api.mcp.dto;

import java.util.UUID;

/** A booked call moved or cancelled: the executive has been sent the update. */
public record McpMeetingChange(UUID meetingId, String change) {

    public static McpMeetingChange moved(UUID meetingId) {
        return new McpMeetingChange(meetingId, "moved");
    }

    public static McpMeetingChange cancelled(UUID meetingId) {
        return new McpMeetingChange(meetingId, "cancelled");
    }
}
