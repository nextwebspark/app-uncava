package app.lightmove.api.mcp.service;

import app.lightmove.api.core.capability.CapabilitySurface;
import app.lightmove.api.core.capability.ExternalWritePolicy;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.security.apikey.ApiKeyScope;
import app.lightmove.api.mcp.model.McpCaller;
import app.lightmove.api.mcp.model.McpToolRefusal;
import io.modelcontextprotocol.server.McpStatelessServerFeatures.SyncToolSpecification;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;

/**
 * Stands between the server and every tool: a scope the caller lacks is a result naming it, a {@link McpToolRefusal}
 * becomes the {@code isError} result it describes, and an answer still past the size cap is refused rather than sent.
 */
@RequiredArgsConstructor
public class McpToolGuard {

    static final String TOO_LARGE = "This answer is too large to return in one call. Narrow it: filter by stage or "
            + "company, ask for fewer rows with limit, or use response_format=concise.";

    private final McpPaging paging;
    private final ExternalWritePolicy writePolicy;

    public SyncToolSpecification guard(SyncToolSpecification tool, Set<ApiKeyScope> needed) {
        return SyncToolSpecification.builder()
                .tool(tool.tool())
                .callHandler((context, request) -> {
                    McpCaller caller = McpToolCalls.callerOf(context);
                    List<ApiKeyScope> missing = needed.stream().filter(scope -> !caller.holds(scope)).toList();
                    if (!missing.isEmpty()) {
                        return refused(missingScopeSentence(caller, missing));
                    }
                    CallToolResult result;
                    try {
                        result = tool.callHandler().apply(context, request);
                    } catch (McpToolRefusal refusal) {
                        return refused(refusal.sentence());
                    }
                    if (result.structuredContent() != null && paging.exceedsCap(result.structuredContent())) {
                        return refused(TOO_LARGE);
                    }
                    return result;
                })
                .build();
    }

    /** A change in a workspace that takes none from AI apps is no scope to grant: no key or reconnection makes it. */
    private String missingScopeSentence(McpCaller caller, List<ApiKeyScope> missing) {
        if (missing.stream().anyMatch(ApiKeyScope::isWrite)
                && !writePolicy.allowsWrites(caller.workspaceId(), CapabilitySurface.MCP)) {
            return ErrorCode.EXTERNAL_WRITES_DISABLED.defaultMessage();
        }
        return "This connection lacks " + missing.stream().map(ApiKeyScope::value).sorted()
                .collect(Collectors.joining(" and "))
                + ". Its owner can grant it in Uncava (Settings → API keys, or reconnect the app).";
    }

    private static CallToolResult refused(String sentence) {
        return CallToolResult.builder().isError(true).addTextContent(sentence).build();
    }
}
