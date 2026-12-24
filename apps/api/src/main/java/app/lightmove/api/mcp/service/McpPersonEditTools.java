package app.lightmove.api.mcp.service;

import app.lightmove.api.core.security.apikey.ApiKeyScope;
import app.lightmove.api.mcp.model.McpToolScopes;
import app.lightmove.api.publicapi.capability.PeopleCapabilities;
import app.lightmove.api.publicapi.dto.PublicDoNotContact;
import app.lightmove.api.publicapi.dto.PublicPeopleAdded;
import app.lightmove.api.publicapi.dto.PublicPeopleToPosition;
import app.lightmove.api.publicapi.dto.PublicPersonOwner;
import app.lightmove.api.publicapi.dto.PublicPersonStanding;
import app.lightmove.api.publicapi.service.PublicApiAuthorizer;
import io.modelcontextprotocol.common.McpTransportContext;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.stereotype.Component;

/**
 * Give a person of the talent pool an owner, mark them do not contact, or put them on a position. Over the same
 * capabilities as the public API, so the gate there decides; listed only once the deployment turns MCP writes on.
 */
@Component
@ConditionalOnBooleanProperty(name = "lightmove.mcp.writes-enabled")
@RequiredArgsConstructor
public class McpPersonEditTools {

    static final String ASSIGN_PERSON_OWNER = "uncava_assign_person_owner";
    static final String MARK_DO_NOT_CONTACT = "uncava_mark_do_not_contact";
    static final String ADD_PEOPLE_TO_POSITION = "uncava_add_people_to_position";

    private static final String NO_SUCH_PERSON =
            "No person %s is in this workspace. A person's id is an executive's personId, from uncava_get_candidate.";
    private static final String UNKNOWN_PERSON_AMONG_THEM = "One of these people is not in this workspace, so nobody was "
            + "added. A person's id is an executive's personId, from uncava_get_candidate.";

    private final McpToolCalls calls;
    private final PublicApiAuthorizer authorizer;
    private final PeopleCapabilities people;

    @McpTool(name = ASSIGN_PERSON_OWNER, generateOutputSchema = true, title = "Give a person an owner",
            description = "Make a staff member the owner of a person of the talent pool, or leave them unowned. The "
                    + "person is an executive's personId. Only when the user asks for it.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = true,
                    idempotentHint = true, openWorldHint = false))
    @McpToolScopes(ApiKeyScope.PEOPLE_WRITE)
    public PublicPersonStanding assignPersonOwner(
            McpTransportContext context,
            @McpToolParam(description = "The person's id: an executive's personId") UUID personId,
            @McpToolParam(description = "The staff member's user id; leave it out to leave them unowned",
                    required = false) UUID ownerUserId) {
        return calls.call(context, ASSIGN_PERSON_OWNER, null, caller -> McpToolCalls.foundOr(() ->
                people.assignOwner(McpToolCalls.capabilityCallerOf(context), personId,
                        new PublicPersonOwner(ownerUserId), null), NO_SUCH_PERSON.formatted(personId)), person -> 1);
    }

    @McpTool(name = MARK_DO_NOT_CONTACT, generateOutputSchema = true, title = "Mark a person do not contact",
            description = "Mark a person of the talent pool do not contact, so nobody in the workspace approaches "
                    + "them on any position; where the workspace has data protection on, it also records their "
                    + "objection. Only when the user asks for it. This tool never clears the mark; the user does that "
                    + "on screen.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = true,
                    idempotentHint = true, openWorldHint = false))
    @McpToolScopes(ApiKeyScope.PEOPLE_WRITE)
    public PublicPersonStanding markDoNotContact(
            McpTransportContext context,
            @McpToolParam(description = "The person's id: an executive's personId") UUID personId,
            @McpToolParam(description = "Why, in the user's words, at most 500 characters", required = false)
            String reason) {
        return calls.call(context, MARK_DO_NOT_CONTACT, null, caller -> McpToolCalls.foundOr(() ->
                people.markDoNotContact(McpToolCalls.capabilityCallerOf(context), personId,
                        new PublicDoNotContact(reason), null), NO_SUCH_PERSON.formatted(personId)), person -> 1);
    }

    @McpTool(name = ADD_PEOPLE_TO_POSITION, generateOutputSchema = true, title = "Put people on a position",
            description = "Put up to 100 people of the talent pool on a position as its executives, by their personId. "
                    + "Those already on it are kept as they are; the workspace's suppression list and restricted "
                    + "processing leave some out, and the answer counts each. Only when the user asks for it.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = false,
                    idempotentHint = true, openWorldHint = false))
    @McpToolScopes({ApiKeyScope.PEOPLE_WRITE, ApiKeyScope.CANDIDATES_WRITE})
    public PublicPeopleAdded addPeopleToPosition(
            McpTransportContext context,
            @McpToolParam(description = "The position's id, from uncava_search_positions") UUID positionId,
            @McpToolParam(description = "1 to 100 people's ids: each an executive's personId") List<UUID> personIds) {
        return calls.call(context, ADD_PEOPLE_TO_POSITION, positionId, caller -> {
            authorizer.requireProjectRead(caller.reader(), positionId);
            return McpToolCalls.foundOr(() -> people.addToPosition(McpToolCalls.capabilityCallerOf(context),
                    positionId, new PublicPeopleToPosition(personIds), null), UNKNOWN_PERSON_AMONG_THEM);
        }, PublicPeopleAdded::added);
    }
}
