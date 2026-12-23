package app.lightmove.api.mcp.service;

import app.lightmove.api.core.security.apikey.ApiKeyScope;
import app.lightmove.api.mcp.dto.McpTaskCancelled;
import app.lightmove.api.mcp.model.McpToolScopes;
import app.lightmove.api.publicapi.capability.TaskCapabilities;
import app.lightmove.api.publicapi.dto.PublicTask;
import app.lightmove.api.publicapi.dto.PublicTaskChange;
import app.lightmove.api.publicapi.service.PublicApiAuthorizer;
import io.modelcontextprotocol.common.McpTransportContext;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.stereotype.Component;

/**
 * Change a task already planned, or cancel it. Over the same capabilities as the public API, so the gate there decides;
 * listed only once the deployment turns MCP writes on.
 */
@Component
@ConditionalOnBooleanProperty(name = "lightmove.mcp.writes-enabled")
@RequiredArgsConstructor
public class McpTaskEditTools {

    static final String UPDATE_TASK = "uncava_update_task";
    static final String CANCEL_TASK = "uncava_cancel_task";

    private static final String NO_SUCH_TASK = "No task %s is on this position. Find it with uncava_list_tasks.";

    private final McpToolCalls calls;
    private final PublicApiAuthorizer authorizer;
    private final TaskCapabilities tasks;

    @McpTool(name = UPDATE_TASK, generateOutputSchema = true, title = "Change a task",
            description = "Change one of a position's tasks: its title, kind, assignee, due time or detail. Send only "
                    + "what changes; the rest is kept, and an empty detail clears it. Only when the user asks for it. "
                    + "Its own people, or whoever manages the position's team, may change it.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = true,
                    idempotentHint = true, openWorldHint = false))
    @McpToolScopes(ApiKeyScope.TASKS_WRITE)
    public PublicTask updateTask(
            McpTransportContext context,
            @McpToolParam(description = "The position's id, from uncava_search_positions") UUID positionId,
            @McpToolParam(description = "The task's id, from uncava_list_tasks") UUID taskId,
            @McpToolParam(description = "What is to be done, on one line", required = false) String title,
            @McpToolParam(description = "call, email, meeting, follow_up or todo", required = false) String kind,
            @McpToolParam(description = "Whose task it is now: the user id of someone on the position's team",
                    required = false) UUID assigneeUserId,
            @McpToolParam(description = "When it is now due, as an ISO-8601 instant such as 2026-12-04T09:00:00Z",
                    required = false) Instant dueAt,
            @McpToolParam(description = "More about it, at most 500 characters; an empty one clears it",
                    required = false) String detail) {
        return calls.call(context, UPDATE_TASK, positionId, caller -> {
            authorizer.requireProjectRead(caller.reader(), positionId);
            return McpToolCalls.foundOr(() -> tasks.update(McpToolCalls.capabilityCallerOf(context), positionId,
                    taskId, new PublicTaskChange(title, kind, assigneeUserId, dueAt, detail), null),
                    NO_SUCH_TASK.formatted(taskId));
        }, task -> 1);
    }

    @McpTool(name = CANCEL_TASK, generateOutputSchema = true, title = "Cancel a task",
            description = "Cancel one of a position's tasks; it stays in the executive's history, marked cancelled. "
                    + "Only when the user asks for it.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = false, destructiveHint = true,
                    idempotentHint = true, openWorldHint = false))
    @McpToolScopes(ApiKeyScope.TASKS_WRITE)
    public McpTaskCancelled cancelTask(
            McpTransportContext context,
            @McpToolParam(description = "The position's id, from uncava_search_positions") UUID positionId,
            @McpToolParam(description = "The task's id, from uncava_list_tasks") UUID taskId) {
        return calls.call(context, CANCEL_TASK, positionId, caller -> {
            authorizer.requireProjectRead(caller.reader(), positionId);
            return McpToolCalls.foundOr(() -> {
                tasks.cancel(McpToolCalls.capabilityCallerOf(context), positionId, taskId, null);
                return McpTaskCancelled.of(taskId);
            }, NO_SUCH_TASK.formatted(taskId));
        }, cancelled -> 1);
    }
}
