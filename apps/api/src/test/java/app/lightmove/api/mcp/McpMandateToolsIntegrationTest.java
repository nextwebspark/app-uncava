package app.lightmove.api.mcp;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.lightmove.api.ApolloUniverse;
import app.lightmove.api.FixtureJdbc;
import app.lightmove.api.IntegrationTest;
import io.modelcontextprotocol.json.schema.JsonSchemaValidator;
import io.modelcontextprotocol.json.schema.jackson3.DefaultJsonSchemaValidator;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;

/** What a connection learns before it searches: the role, who is hiring, and the companies to leave out. */
@IntegrationTest
class McpMandateToolsIntegrationTest extends McpFlowSupport {

    private static final String BRIEF = "uncava_get_brief";
    private static final String HIRING_CONTEXT = "uncava_get_hiring_context";
    private static final String EXCLUSIONS = "uncava_get_exclusions";

    @Autowired @FixtureJdbc JdbcTemplate db;

    @Test
    @DisplayName("the brief answers what the role is; its pay needs the pay scope, and its internal notes and the "
            + "names in its org chart never leave")
    void brief() throws Exception {
        String admin = adminOf(domain);
        String position = project(admin, "Chief Financial Officer");
        writeBrief(admin, position);

        String key = keyOf(admin, "projects:read", "mcp:use");
        JsonNode brief = resultOf(tool(key, BRIEF, on(position)));
        assertThat(brief.get("title").asText()).isEqualTo("Chief Financial Officer");
        assertThat(brief.get("seniority").asText()).isEqualTo("C-Suite");
        assertThat(brief.get("country").asText()).isEqualTo("Saudi Arabia");
        assertThat(brief.get("reason").asText()).isEqualTo("NEW_ROLE");
        assertThat(brief.get("confidential").asBoolean()).isTrue();
        assertThat(textsOf(brief.get("responsibilities"))).containsExactly("Lead the listing");
        assertThat(textsOf(brief.get("strategicPriorities"))).containsExactly("IPO");
        assertThat(brief.get("reportsTo").asText()).isEqualTo("Group CEO");
        assertThat(textsOf(brief.get("directReports"))).containsExactly("Head of Treasury");
        assertThat(brief.at("/criteria/0/text").asText()).isEqualTo("Has led an IPO");
        assertThat(brief.at("/competencies/0/panel").asText()).isEqualTo("technical");
        assertThat(brief.get("compensation").isNull()).as("no pay scope").isTrue();
        assertThat(brief.toString()).doesNotContain("Board has lost patience", "Fahad Al-Otaibi", "Noura Saleh");

        JsonNode paid = resultOf(tool(keyOf(admin, "projects:read", "candidates.compensation:read", "mcp:use"), BRIEF,
                on(position)));
        assertThat(paid.at("/compensation/currency").asText()).isEqualTo("SAR");
        assertThat(paid.at("/compensation/salaryMax").asLong()).isEqualTo(1_500_000);

        assertThat(rest(keyOf(admin, "projects:read"), position, "brief")).as("the public API answers the same brief")
                .isEqualTo(brief);
    }

    @Test
    @DisplayName("in-house, the hiring company is the firm until the business unit records its own market")
    void hiringContextInHouse() throws Exception {
        String admin = adminOf(domain);
        String position = project(admin, "Chief Financial Officer");
        persona(admin, "/api/v1/workspace/persona", """
                {"summary":"Gulf retail and property group","sectors":["Retail"],
                 "competitors":["Majid Al Futtaim"],"geographies":["UAE"]}""");
        String key = keyOf(admin, "projects:read", "mcp:use");

        JsonNode firm = resultOf(tool(key, HIRING_CONTEXT, on(position)));
        assertThat(firm.get("hiringFor").asText()).isEqualTo("firm");
        assertThat(firm.at("/hiringCompany/name").asText()).isEqualTo("MCP Firm");
        assertThat(textsOf(firm.at("/hiringCompany/competitors"))).containsExactly("Majid Al Futtaim");
        assertThat(firm.get("firm").isNull()).isTrue();

        persona(admin, "/api/v1/clients/" + clientOf(position) + "/persona", """
                {"summary":"The group's hospitals","sectors":["Hospitals"]}""");

        JsonNode businessUnit = resultOf(tool(key, HIRING_CONTEXT, on(position)));
        assertThat(businessUnit.get("hiringFor").asText()).isEqualTo("businessUnit");
        assertThat(textsOf(businessUnit.at("/hiringCompany/sectors"))).containsExactly("Hospitals");
        assertThat(businessUnit.at("/firm/name").asText()).isEqualTo("MCP Firm");
        assertThat(businessUnit.get("firm").has("sectors")).as("the parent's market is not the unit's").isFalse();
    }

    @Test
    @DisplayName("at an agency, the hiring company is the client, and the agency is told by its name and business alone")
    void hiringContextAtAnAgency() throws Exception {
        String alok = "alok@" + domain;
        createWorkspace(verifiedUser("Alok Kumar", alok), "Gulf Search Partners", "AGENCY");
        String admin = login(alok);
        String position = project(admin, "Chief Medical Officer");
        persona(admin, "/api/v1/clients/" + clientOf(position) + "/persona", """
                {"summary":"Private hospital operator","sectors":["Hospitals"],"competitors":["Dallah Health"]}""");
        persona(admin, "/api/v1/workspace/persona", """
                {"summary":"Executive search in the Gulf","competitors":["Rival Search"],"notes":"Our own plans"}""");

        JsonNode context = resultOf(tool(keyOf(admin, "projects:read", "mcp:use"), HIRING_CONTEXT, on(position)));

        assertThat(context.get("hiringFor").asText()).isEqualTo("client");
        assertThat(textsOf(context.at("/hiringCompany/competitors"))).containsExactly("Dallah Health");
        assertThat(context.at("/firm/name").asText()).isEqualTo("Gulf Search Partners");
        assertThat(context.at("/firm/about").asText()).isEqualTo("Executive search in the Gulf");
        assertThat(context.toString()).doesNotContain("Rival Search", "Our own plans");
    }

    @Test
    @DisplayName("exclusions are the off-limits list and the declined companies, never one holding a declined executive")
    void exclusions() throws Exception {
        ApolloUniverse universe = new ApolloUniverse(db);
        universe.reset();
        universe.company("m1", "Aurora Desalination").country("Saudi Arabia").insert();
        String admin = adminOf(domain);
        String position = project(admin, "Chief Financial Officer");
        mvc.perform(as(admin, put("/api/v1/projects/" + position + "/strategy/off-limits"))
                .content("{\"apolloAccountIds\":[\"m1\"]}")).andExpect(status().isOk());
        String masdar = capture(admin, position, "Masdar");
        mvc.perform(as(admin, patch("/api/v1/projects/" + position + "/triage/" + masdar))
                .content("{\"status\":\"declined\"}")).andExpect(status().isOk());
        String acwa = capture(admin, position, "ACWA Power");
        String layla = body(mvc.perform(as(admin, post("/api/v1/projects/" + position + "/candidates")).content("""
                {"triageCompanyId":"%s","fullName":"Layla Haddad"}""".formatted(acwa)))
                .andExpect(status().isCreated()).andReturn()).get("id").asText();
        mvc.perform(as(admin, put("/api/v1/projects/" + position + "/candidates/" + layla + "/triage-status"))
                .content("{\"status\":\"declined\"}")).andExpect(status().isOk());

        JsonNode found = resultOf(tool(keyOf(admin, "companies:read", "mcp:use"), EXCLUSIONS, on(position)));

        assertThat(namesOf(found.get("offLimits"))).containsExactly("Aurora Desalination");
        assertThat(found.at("/offLimits/0/apolloAccountId").asText()).isEqualTo("m1");
        assertThat(namesOf(found.get("declined"))).as("ACWA Power is still in the universe").containsExactly("Masdar");
        assertThat(found.at("/declined/0/id").asText()).isEqualTo(masdar);
        assertThat(found.get("declinedTotal").asLong()).isEqualTo(1);
        assertThat(found.get("notice").isNull()).isTrue();
        assertThat(rest(keyOf(admin, "companies:read"), position, "exclusions").get("declined"))
                .isEqualTo(found.get("declined"));
    }

    @Test
    @DisplayName("a colleague seated only as the client reads the position, and none of what the team keeps on it")
    void clientSeatIsRefused() throws Exception {
        String admin = adminOf(domain);
        String position = project(admin, "Chief Financial Officer");
        String sara = seatedAsClient(admin, position);

        String key = keyOf(sara, "projects:read", "companies:read", "mcp:use");
        assertThat(resultOf(tool(key, "uncava_get_position", on(position))).get("title").asText())
                .isEqualTo("Chief Financial Officer");
        for (String name : List.of(BRIEF, HIRING_CONTEXT, EXCLUSIONS)) {
            assertThat(refusalOf(tool(key, name, on(position)))).as(name)
                    .startsWith("No position " + position + " is readable through this connection.");
        }

        String restKey = keyOf(sara, "projects:read", "companies:read");
        for (String read : List.of("brief", "exclusions")) {
            mvc.perform(get("/api/v1/public/projects/" + position + "/" + read)
                    .header("Authorization", "Bearer " + restKey)).andExpect(status().isForbidden());
        }
    }

    @Test
    @DisplayName("a position with nothing written answers each tool within its published schema")
    void blankPositionMatchesTheSchemas() throws Exception {
        String admin = adminOf(domain);
        String position = project(admin, "Chief Financial Officer");
        db.update("delete from app_lm_position where project_id = ?::uuid", position);
        String key = keyOf(admin, "projects:read", "companies:read", "candidates.compensation:read", "mcp:use");
        JsonNode listed = rpc(key, LIST_TOOLS).at("/result/tools");
        JsonSchemaValidator validator = new DefaultJsonSchemaValidator();

        for (String name : List.of(BRIEF, HIRING_CONTEXT, EXCLUSIONS)) {
            JsonNode schema = listed.valueStream().filter(tool -> name.equals(tool.get("name").asText()))
                    .findFirst().orElseThrow().get("outputSchema");
            JsonNode answer = resultOf(tool(key, name, on(position)));
            JsonSchemaValidator.ValidationResponse validation = validator.validate(asMap(schema), asMap(answer));
            assertThat(validation.valid()).as(name + ": " + validation.errorMessage()).isTrue();
        }
        assertThat(db.queryForObject("select count(*) from app_lm_position where project_id = ?::uuid", Integer.class,
                position)).as("reading a brief never drafts one").isZero();
    }

    private String seatedAsClient(String admin, String position) throws Exception {
        String sara = "sara@" + domain;
        inviteAndAccept(admin, "Sara Al-Mansour", sara, "MEMBER");
        String representative = body(mvc.perform(as(admin, post("/api/v1/clients/" + clientOf(position)
                + "/representatives")).content("""
                {"fullName":"Sara Al-Mansour","position":"Sponsor","email":"%s"}""".formatted(sara)))
                .andExpect(status().isCreated()).andReturn()).get("id").asText();
        mvc.perform(as(admin, post("/api/v1/projects/" + position + "/representatives")).content("""
                {"representativeId":"%s"}""".formatted(representative))).andExpect(status().isOk());
        return login(sara);
    }

    private String clientOf(String position) {
        return db.queryForObject("select client_id::text from app_lm_project where id = ?::uuid", String.class,
                position);
    }

    private void writeBrief(String admin, String position) throws Exception {
        section(admin, position, "details", """
                {"roleTitle":"Chief Financial Officer","department":"Group Finance","locationCity":"Riyadh",
                 "locationCountry":"Saudi Arabia","employmentType":"FULL_TIME_PERMANENT","seniority":"C_SUITE",
                 "responsibilities":[{"text":"Lead the listing"}],"narrative":"A first CFO for the group."}""");
        section(admin, position, "context", """
                {"mandateReason":"NEW_ROLE","businessDriver":"Preparing to list","confidential":true,
                 "strategicPriorities":[{"name":"IPO","selected":true},{"name":"Cost out","selected":false}],
                 "internalContext":"Board has lost patience"}""");
        section(admin, position, "reporting", """
                {"orgChart":[
                  {"nodeId":"00000000-0000-0000-0000-000000000001","title":"Group CEO","name":"Fahad Al-Otaibi",
                   "mandateSeat":false},
                  {"nodeId":"00000000-0000-0000-0000-000000000002",
                   "parentNodeId":"00000000-0000-0000-0000-000000000001","title":"Chief Financial Officer",
                   "mandateSeat":true},
                  {"nodeId":"00000000-0000-0000-0000-000000000003",
                   "parentNodeId":"00000000-0000-0000-0000-000000000002","title":"Head of Treasury",
                   "name":"Noura Saleh","mandateSeat":false}],
                 "teamSize":"45 across 3 markets"}""");
        section(admin, position, "compensation", """
                {"currency":"SAR","salaryMin":1200000,"salaryMax":1500000,"baseSalaryMode":"ANNUAL","benefits":[]}""");
        section(admin, position, "criteria", """
                {"criteria":[{"text":"Has led an IPO","mode":"REQUIRED"}]}""");
        section(admin, position, "competencies", """
                {"technical":[{"name":"Capital markets","weight":100}],
                 "behavioural":[{"name":"Board presence","weight":100}],"technicalShare":60}""");
    }

    private void section(String admin, String position, String section, String json) throws Exception {
        mvc.perform(as(admin, put("/api/v1/projects/" + position + "/position/" + section)).content(json))
                .andExpect(status().isOk());
    }

    private void persona(String admin, String url, String json) throws Exception {
        mvc.perform(as(admin, put(url)).content(json)).andExpect(status().isOk());
    }

    private JsonNode rest(String key, String position, String read) throws Exception {
        return body(mvc.perform(get("/api/v1/public/projects/" + position + "/" + read)
                .header("Authorization", "Bearer " + key)).andExpect(status().isOk()).andReturn());
    }

    private static MockHttpServletRequestBuilder as(String bearer, MockHttpServletRequestBuilder request) {
        return request.header("Authorization", "Bearer " + bearer).contentType(MediaType.APPLICATION_JSON);
    }

    private static String on(String positionId) {
        return "{\"positionId\":\"" + positionId + "\"}";
    }

    private static List<String> textsOf(JsonNode values) {
        return values.valueStream().map(JsonNode::asText).toList();
    }

    private static List<String> namesOf(JsonNode companies) {
        return companies.valueStream().map(company -> company.get("name").asText()).toList();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> asMap(JsonNode node) {
        return json.convertValue(node, Map.class);
    }
}
