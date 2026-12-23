package app.lightmove.api.mcp.service;

import app.lightmove.api.core.security.apikey.ApiKeyScope;
import app.lightmove.api.mcp.dto.McpMeetings;
import app.lightmove.api.mcp.model.McpToolScopes;
import app.lightmove.api.publicapi.capability.MeetingCapabilities;
import app.lightmove.api.publicapi.dto.PublicMeetingSlots;
import app.lightmove.api.publicapi.service.PublicApiAuthorizer;
import io.modelcontextprotocol.common.McpTransportContext;
import java.time.LocalDate;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Component;

/** An executive's meetings and the caller's free times, read through the capabilities the public API reads them with. */
@Component
@RequiredArgsConstructor
public class McpMeetingTools {

    static final String LIST_MEETINGS = "uncava_list_meetings";
    static final String FIND_MEETING_SLOTS = "uncava_find_meeting_slots";

    private static final String NO_SUCH_EXECUTIVE = "No executive %s is on this position.";

    private final McpToolCalls calls;
    private final PublicApiAuthorizer authorizer;
    private final MeetingCapabilities meetings;

    @McpTool(name = LIST_MEETINGS, generateOutputSchema = true, title = "List an executive's meetings",
            description = "List the meetings on the team's calendars with one of a position's executives: the coming "
                    + "ones soonest first, then the latest past ones, each with whose calendar holds it and whether "
                    + "you may move or cancel it.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false, idempotentHint = true,
                    openWorldHint = false))
    @McpToolScopes(ApiKeyScope.MEETINGS_READ)
    public McpMeetings listMeetings(
            McpTransportContext context,
            @McpToolParam(description = "The position's id, from uncava_search_positions") UUID positionId,
            @McpToolParam(description = "The executive's id, from uncava_list_candidates") UUID candidateId) {
        return calls.call(context, LIST_MEETINGS, positionId, caller -> {
            authorizer.requireProjectRead(caller.reader(), positionId);
            return McpMeetings.of(McpToolCalls.foundOr(() -> meetings.list(McpToolCalls.capabilityCallerOf(context),
                    positionId, candidateId), NO_SUCH_EXECUTIVE.formatted(candidateId)));
        }, McpMeetings::size);
    }

    @McpTool(name = FIND_MEETING_SLOTS, generateOutputSchema = true, title = "Find free times on your calendar",
            description = "Find the free times inside your working hours on your own connected calendar, over 1 to 7 "
                    + "days, to offer or book a call with one of a position's executives. Times are ISO-8601 instants; "
                    + "say them to the user in the calendar's timeZone.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false, idempotentHint = true,
                    openWorldHint = false))
    @McpToolScopes(ApiKeyScope.MEETINGS_READ)
    public PublicMeetingSlots findMeetingSlots(
            McpTransportContext context,
            @McpToolParam(description = "The position's id, from uncava_search_positions") UUID positionId,
            @McpToolParam(description = "The executive's id, from uncava_list_candidates") UUID candidateId,
            @McpToolParam(description = "The first day, as YYYY-MM-DD; today when omitted", required = false)
            LocalDate from,
            @McpToolParam(description = "How many days, 1 to 7; 7 when omitted", required = false) Integer days) {
        return calls.call(context, FIND_MEETING_SLOTS, positionId, caller -> {
            authorizer.requireProjectRead(caller.reader(), positionId);
            return McpToolCalls.foundOr(() -> meetings.slots(McpToolCalls.capabilityCallerOf(context), positionId,
                    candidateId, from, days == null ? 7 : days), NO_SUCH_EXECUTIVE.formatted(candidateId));
        }, found -> found.free().size());
    }
}
