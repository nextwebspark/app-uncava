package app.lightmove.api.assistant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.lightmove.api.FlowTestSupport;
import app.lightmove.api.IntegrationTest;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

/** {@code lightmove.assistant.enabled: false}: nothing the assistant would do runs, and Strategy offers none of it. */
@IntegrationTest
@TestPropertySource(properties = "lightmove.assistant.enabled=false")
class AssistantSwitchedOffIntegrationTest extends FlowTestSupport {

    @Test
    @DisplayName("switched off: an ask, a card's filing and a change's confirmation answer 409; chats still read")
    void refusesWhatTheAssistantWouldDo() throws Exception {
        String alok = "alok@" + domain;
        createWorkspace(verifiedUser("Alok Kumar", alok), "Assistant Off Firm");
        String admin = login(alok);
        String clientId = body(created(admin, "/api/v1/clients", """
                {"customName":"Off Client"}""")).get("id").asText();
        String projectId = body(created(admin, "/api/v1/projects", """
                {"clientId":"%s","positionTitle":"Head of Retail"}""".formatted(clientId))).get("id").asText();

        mvc.perform(get("/api/v1/projects/" + projectId + "/strategy").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assistantOffered").value(false));
        assertDisabled(mvc.perform(post("/api/v1/projects/" + projectId + "/assistant/ask")
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"Top retailers\"}"))
                .andReturn());
        // Refused before the turn is looked up: an earlier answer's card or change does not run either.
        String turnId = UUID.randomUUID().toString();
        assertDisabled(mvc.perform(post("/api/v1/assistant/turns/" + turnId + "/accept")
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyIds\":[\"a1\"]}"))
                .andReturn());
        assertDisabled(mvc.perform(post("/api/v1/assistant/turns/" + turnId + "/changes")
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"changes\":[{\"index\":0}]}"))
                .andReturn());

        mvc.perform(get("/api/v1/projects/" + projectId + "/assistant/threads")
                        .header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk());
    }

    private MvcResult created(String bearer, String url, String requestBody) throws Exception {
        return mvc.perform(post(url)
                        .header("Authorization", "Bearer " + bearer)
                        .contentType(MediaType.APPLICATION_JSON).content(requestBody))
                .andExpect(status().isCreated()).andReturn();
    }

    private void assertDisabled(MvcResult result) throws Exception {
        assertThat(result.getResponse().getStatus()).isEqualTo(409);
        assertThat(codeOf(result)).isEqualTo("ASSISTANT_DISABLED");
    }
}
