package app.lightmove.api.mcp.dto;

import java.util.UUID;

/** A task cancelled: it stays in the executive's history, marked so. */
public record McpTaskCancelled(UUID taskId, String status) {

    public static McpTaskCancelled of(UUID taskId) {
        return new McpTaskCancelled(taskId, "cancelled");
    }
}
