package app.lightmove.api.mcp;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.lightmove.api.ApolloUniverse;
import app.lightmove.api.FixtureJdbc;
import app.lightmove.api.IntegrationTest;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

/** The per-call result cap, made small enough to reach. Its own class: the suite runs with production's. */
@IntegrationTest
@TestPropertySource(properties = "lightmove.mcp.max-result-chars=1400")
class McpResultCapIntegrationTest extends McpFlowSupport {

    private static final List<String> COMPANIES = List.of("Aramco", "SABIC", "Ma'aden", "ACWA Power", "Masdar",
            "Emirates Global Aluminium");

    @Autowired @FixtureJdbc JdbcTemplate db;

    @Test
    @DisplayName("a page past the cap is cut with a notice, and its cursor reads on from the first row left out")
    void cutPageReadsOn() throws Exception {
        String admin = adminOf(domain);
        String finance = project(admin, "Chief Financial Officer");
        for (String name : COMPANIES) {
            capture(admin, finance, name);
        }
        String token = connect(registerClient(), admin, "companies:read", "candidates:read").get("access_token")
                .asText();

        List<String> seen = new ArrayList<>();
        String cursor = "";
        JsonNode first = null;
        do {
            JsonNode page = resultOf(tool(token, "uncava_list_companies", "{\"positionId\":\"" + finance
                    + "\",\"limit\":6" + (cursor.isEmpty() ? "" : ",\"cursor\":\"" + cursor + "\"") + "}"));
            first = first == null ? page : first;
            page.get("companies").forEach(company -> seen.add(company.get("name").asText()));
            cursor = page.path("nextCursor").asText("");
        } while (!cursor.isEmpty());

        assertThat(first.get("companies").size()).isLessThan(COMPANIES.size());
        assertThat(first.get("notice").asText()).startsWith("Cut to " + first.get("companies").size() + " of 6 rows");
        assertThat(seen).as("nothing skipped, nothing twice").containsExactlyInAnyOrderElementsOf(COMPANIES);

        JsonNode universe = resultOf(tool(token, "uncava_get_universe", "{\"positionId\":\"" + finance + "\"}"));
        assertThat(universe.get("companies").size()).isLessThan(COMPANIES.size());
        assertThat(universe.get("totalCompanies").asInt()).isEqualTo(COMPANIES.size());
        assertThat(universe.get("notice").asText()).contains("uncava_list_companies");
    }

    @Test
    @DisplayName("exclusions past the cap are cut, still count every company, and say where the rest are read")
    void cutExclusionsSayWhereTheRestAre() throws Exception {
        ApolloUniverse universe = new ApolloUniverse(db);
        universe.reset();
        List<String> offLimits = new ArrayList<>();
        for (int number = 1; number <= COMPANIES.size(); number++) {
            universe.company("cap" + number, COMPANIES.get(number - 1)).country("Saudi Arabia").insert();
            offLimits.add("\"cap" + number + "\"");
        }
        String admin = adminOf(domain);
        String finance = project(admin, "Chief Financial Officer");
        mvc.perform(put("/api/v1/projects/" + finance + "/strategy/off-limits")
                .header("Authorization", "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"apolloAccountIds\":[" + String.join(",", offLimits) + "]}")).andExpect(status().isOk());
        for (String name : List.of("Jarir", "Panda", "Tanmiah")) {
            mvc.perform(patch("/api/v1/projects/" + finance + "/triage/" + capture(admin, finance, name))
                    .header("Authorization", "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"status\":\"declined\"}")).andExpect(status().isOk());
        }
        String token = connect(registerClient(), admin, "companies:read").get("access_token").asText();

        JsonNode cut = resultOf(tool(token, "uncava_get_exclusions", "{\"positionId\":\"" + finance + "\"}"));

        assertThat(cut.get("offLimits").size()).isBetween(1, COMPANIES.size() - 1);
        assertThat(cut.get("offLimitsTotal").asInt()).isEqualTo(COMPANIES.size());
        assertThat(cut.get("declined").size()).isBetween(1, 2);
        assertThat(cut.get("declinedTotal").asInt()).isEqualTo(3);
        assertThat(cut.get("notice").asText())
                .contains("Cut to " + cut.get("offLimits").size() + " of 6 off-limits companies", "Strategy page")
                .contains("Cut to " + cut.get("declined").size() + " of 3 declined companies",
                        "keeping only the rows whose own stage is declined");
    }
}
