package app.lightmove.api.mcp.service;

import app.lightmove.api.core.security.apikey.ApiKeyScope;
import app.lightmove.api.mcp.dto.McpMeetingChange;
import app.lightmove.api.mcp.model.McpToolScopes;
import app.lightmove.api.publicapi.capability.MeetingCapabilities;
import app.lightmove.api.publicapi.dto.PublicBookedMeeting;
import app.lightmove.api.publicapi.dto.PublicMeetingMove;
import app.lightmove.api.publicapi.dto.PublicNewMeeting;
import app.lightmove.api.publicapi.service.PublicApiAuthorizer;
import app.lightmove.api.publicapi.service.PublicIdempotency;
import io.modelcontextprotocol.common.McpTransportContext;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

/**
 * Book a call, move it and cancel it, over the capabilities the public API uses. Each sends the executive an invite
 * or its update, so each reaches someone outside Uncava ({@code openWorldHint}), and each is a person's, made from
 * their own calendar: a workspace key is refused. Not a bean, so not listed, until the deployment turns MCP writes on.
 */
@Component
@ConditionalOnBooleanProperty(name = "lightmove.mcp.writes-enabled")
@RequiredArgsConstructor
public class McpMeetingWriteTools {

    static final String BOOK_MEETING = "uncava_book_meeting";
    static final String RESCHEDULE_MEETING = "uncava_reschedule_meeting";
    static final String CANCEL_MEETING = "uncava_cancel_meeting";

    private static final String NO_SUCH_EXECUTIVE = "No executive %s is on this position.";
    private static final String NO_SUCH_MEETING = "No meeting %s is on this executive's calendar. Find it with "
            + "uncava_list_meetings.";

    private final McpToolCalls calls;
    private final PublicApiAuthorizer authorizer;
    private final MeetingCapabilities meetings;
    private final PublicIdempotency idempotency;
    private final ObjectMapper json;

    @McpTool(name = BOOK_MEETING, generateOutputSchema = true, title = "Book a call with an executive",
            description = "Book a call with one of a position's executives from your own calendar: the executive "
                    + "receives the invite at once, and moves to Engaged. Only when the user asks for it, at a time "
                    + "they agreed, ideally one from uncava_find_meeting_slots. The invite goes to an address on file "
                    + "for the executive (the first one when inviteAddress is omitted). Pass an idempotency_key (any "
                    + "new UUID) and reuse it if you retry, so no second invite is sent.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = false,
                    idempotentHint = false, openWorldHint = true))
    @McpToolScopes(ApiKeyScope.MEETINGS_WRITE)
    public PublicBookedMeeting bookMeeting(
            McpTransportContext context,
            @McpToolParam(description = "The position's id, from uncava_search_positions") UUID positionId,
            @McpToolParam(description = "The executive's id, from uncava_list_candidates") UUID candidateId,
            @McpToolParam(description = "When it starts, as an ISO-8601 instant such as 2026-12-04T09:00:00Z")
            Instant startsAt,
            @McpToolParam(description = "How long it is, in minutes, 5 to 480") Integer minutes,
            @McpToolParam(description = "google_meet, microsoft_teams, zoom or none") String video,
            @McpToolParam(description = "The invite's title, such as Call with Layla Haddad") String title,
            @McpToolParam(description = "One of the executive's addresses on file; the first on file when omitted",
                    required = false) String inviteAddress,
            @McpToolParam(description = "A new UUID naming this booking; send the same one if you retry it",
                    required = false) String idempotency_key) {
        return calls.call(context, BOOK_MEETING, positionId, caller -> {
            authorizer.requireProjectRead(caller.reader(), positionId);
            PublicNewMeeting meeting = new PublicNewMeeting(startsAt, minutes, video, title, inviteAddress);
            PublicIdempotency.Answer answer = idempotency.once(caller.workspaceId(), caller.credentialId(),
                    idempotency_key, "mcp " + BOOK_MEETING + " " + positionId + " " + candidateId, meeting, 201,
                    () -> McpToolCalls.foundOr(() -> meetings.book(McpToolCalls.capabilityCallerOf(context),
                            positionId, candidateId, meeting, null),
                            NO_SUCH_EXECUTIVE.formatted(candidateId)));
            return json.treeToValue(answer.body(), PublicBookedMeeting.class);
        }, booked -> 1);
    }

    @McpTool(name = RESCHEDULE_MEETING, generateOutputSchema = true, title = "Move a booked call",
            description = "Move a call booked in Uncava on your own calendar to a new time; the executive receives "
                    + "the updated invite. Only when the user asks for it, at a time they agreed.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = true,
                    idempotentHint = true, openWorldHint = true))
    @McpToolScopes(ApiKeyScope.MEETINGS_WRITE)
    public McpMeetingChange rescheduleMeeting(
            McpTransportContext context,
            @McpToolParam(description = "The position's id, from uncava_search_positions") UUID positionId,
            @McpToolParam(description = "The executive's id, from uncava_list_candidates") UUID candidateId,
            @McpToolParam(description = "The meeting's id, from uncava_list_meetings") UUID meetingId,
            @McpToolParam(description = "When it now starts, as an ISO-8601 instant") Instant startsAt,
            @McpToolParam(description = "How long it now is, in minutes, 5 to 480") Integer minutes) {
        return calls.call(context, RESCHEDULE_MEETING, positionId, caller -> {
            authorizer.requireProjectRead(caller.reader(), positionId);
            McpToolCalls.foundOr(() -> {
                meetings.reschedule(McpToolCalls.capabilityCallerOf(context), positionId, candidateId, meetingId,
                        new PublicMeetingMove(startsAt, minutes), null);
                return meetingId;
            }, NO_SUCH_MEETING.formatted(meetingId));
            return McpMeetingChange.moved(meetingId);
        }, moved -> 1);
    }

    @McpTool(name = CANCEL_MEETING, generateOutputSchema = true, title = "Cancel a booked call",
            description = "Cancel a call booked in Uncava on your own calendar; the executive is told it is "
                    + "cancelled. Only when the user asks for it.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = true,
                    idempotentHint = true, openWorldHint = true))
    @McpToolScopes(ApiKeyScope.MEETINGS_WRITE)
    public McpMeetingChange cancelMeeting(
            McpTransportContext context,
            @McpToolParam(description = "The position's id, from uncava_search_positions") UUID positionId,
            @McpToolParam(description = "The executive's id, from uncava_list_candidates") UUID candidateId,
            @McpToolParam(description = "The meeting's id, from uncava_list_meetings") UUID meetingId) {
        return calls.call(context, CANCEL_MEETING, positionId, caller -> {
            authorizer.requireProjectRead(caller.reader(), positionId);
            McpToolCalls.foundOr(() -> {
                meetings.cancel(McpToolCalls.capabilityCallerOf(context), positionId, candidateId, meetingId, null);
                return meetingId;
            }, NO_SUCH_MEETING.formatted(meetingId));
            return McpMeetingChange.cancelled(meetingId);
        }, cancelled -> 1);
    }
}
