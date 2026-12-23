package app.lightmove.api.publicapi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.lightmove.api.IntegrationTest;
import app.lightmove.api.mcp.McpFlowSupport;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

/**
 * The deployment's switches for writes, off: a write route is a 404, no write tool is listed and no AI app is offered a
 * change, even in a workspace whose admin allowed both doors — the deployment decides first.
 */
@IntegrationTest
@TestPropertySource(properties = {"lightmove.public-api.writes-enabled=false", "lightmove.mcp.writes-enabled=false"})
class ExternalWritesSwitchedOffIntegrationTest extends McpFlowSupport {

    @Test
    @DisplayName("every write route answers 404 and tools/list holds reads alone")
    void writesAreAbsent() throws Exception {
        String admin = adminOf(domain);
        String projectId = project(admin, "Chief Financial Officer");
        String candidateId = body(mvc.perform(post("/api/v1/projects/" + projectId + "/candidates")
                        .header("Authorization", "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"triageCompanyId":"%s","fullName":"Layla Haddad"}"""
                                .formatted(capture(admin, projectId, "ACWA Power"))))
                .andExpect(status().isCreated()).andReturn()).get("id").asText();
        mvc.perform(put("/api/v1/workspace/external-writes").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicApi\":true,\"mcp\":true}"))
                .andExpect(status().isOk());
        String key = keyOf(admin, "candidates:write", "companies:write", "mcp:use");

        assertThat(body(mvc.perform(put("/api/v1/public/projects/" + projectId + "/candidates/" + candidateId
                                + "/status")
                        .header("Authorization", "Bearer " + key).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"contacted\"}"))
                .andExpect(status().isNotFound()).andReturn()).get("code").asText()).isEqualTo("NOT_FOUND");
        mvc.perform(put("/api/v1/public/projects/" + projectId + "/companies/" + UUID.randomUUID() + "/stage")
                        .header("Authorization", "Bearer " + key).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"declined\"}"))
                .andExpect(status().isNotFound());

        assertThat(rpc(key, LIST_TOOLS).at("/result/tools").valueStream().map(tool -> tool.get("name").asText()))
                .isNotEmpty()
                .noneMatch(name -> name.startsWith("uncava_change_") || name.startsWith("uncava_move_")
                        || name.startsWith("uncava_add_"));
    }

    @Test
    @DisplayName("an AI app is offered no change: not in the metadata, not on the consent screen, not in a grant")
    void oauthOffersNoChange() throws Exception {
        String admin = adminOf(domain);
        mvc.perform(put("/api/v1/workspace/external-writes").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicApi\":true,\"mcp\":true}"))
                .andExpect(status().isOk());
        for (String path : List.of("/.well-known/oauth-authorization-server", METADATA + MCP)) {
            assertThat(body(mvc.perform(get(path)).andReturn()).get("scopes_supported").toString()).as(path)
                    .contains("tasks:read").doesNotContain(":write");
        }

        String clientId = registerClient();
        JsonNode context = body(mvc.perform(get("/api/v1/oauth/consent-context").param("client_id", clientId)
                        .param("scope", "tasks:read tasks:write").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk()).andReturn());
        assertThat(context.get("requestedScopes").toString()).isEqualTo("[\"tasks:read\"]");
        assertThat(context.at("/workspaces/0/changesAllowed").asBoolean()).isFalse();

        String token = connect(clientId, admin, "tasks:read", "tasks:write").get("access_token").asText();
        assertThat(mcpTokens.decode(token).getClaimAsStringList("scope")).containsExactly("tasks:read");
    }
}
