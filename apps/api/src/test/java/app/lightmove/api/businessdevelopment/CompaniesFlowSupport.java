package app.lightmove.api.businessdevelopment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.lightmove.api.candidate.PipelineFlowSupport;
import app.lightmove.api.core.time.model.DateTimePreferences;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;

/** An agency workspace and the calls the Companies page makes. */
abstract class CompaniesFlowSupport extends PipelineFlowSupport {

    static final String COMPANIES = "/api/v1/business-development/companies";

    /** Its own day, which is a day ahead of UTC's for four hours of every evening there. */
    static LocalDate today() {
        return LocalDate.now(DateTimePreferences.STANDARD.zone());
    }

    void agency(String name) throws Exception {
        String address = "alok@" + domain;
        workspaceId = createWorkspace(verifiedUser("Alok Kumar", address), name, "AGENCY");
        admin = login(address);
    }

    String company(String name) throws Exception {
        return company(name, "");
    }

    /** {@code more} is further fields, each led by a comma. */
    String company(String name, String more) throws Exception {
        MvcResult added = write(admin, "POST", COMPANIES, """
                {"name":"%s","relationship":"PROSPECT"%s}""".formatted(name, more));
        assertThat(added.getResponse().getStatus()).as(added.getResponse().getContentAsString()).isEqualTo(201);
        return body(added).at("/company/id").asText();
    }

    String positionAt(String companyId, String title) throws Exception {
        return body(write(admin, "POST", "/api/v1/projects", """
                {"clientId":"%s","positionTitle":"%s"}""".formatted(companyId, title))).get("id").asText();
    }

    String person(String companyId, String fullName, String decisionRole) throws Exception {
        MvcResult added = write(admin, "POST", COMPANIES + "/" + companyId + "/people", """
                {"fullName":"%s","title":"Chief Executive Officer","decisionRole":"%s"}"""
                .formatted(fullName, decisionRole));
        assertThat(added.getResponse().getStatus()).as(added.getResponse().getContentAsString()).isEqualTo(201);
        return body(added).get("personId").asText();
    }

    void archiveCompany(String companyId, String name) throws Exception {
        MvcResult archived = write(admin, "POST", "/api/v1/clients/" + companyId + "/archive", """
                {"confirmName":"%s"}""".formatted(name));
        assertThat(archived.getResponse().getStatus()).as(archived.getResponse().getContentAsString()).isEqualTo(200);
    }

    MvcResult read(String token, String url) throws Exception {
        return mvc.perform(get(url).header("Authorization", "Bearer " + token)).andReturn();
    }

    JsonNode ok(String token, String url) throws Exception {
        return body(mvc.perform(get(url).header("Authorization", "Bearer " + token)).andExpect(status().isOk())
                .andReturn());
    }

    MvcResult remove(String token, String url) throws Exception {
        return mvc.perform(delete(url).header("Authorization", "Bearer " + token)).andReturn();
    }

    JsonNode detail(String companyId) throws Exception {
        return ok(admin, COMPANIES + "/" + companyId);
    }

    JsonNode row(String companyId) throws Exception {
        for (JsonNode row : ok(admin, COMPANIES)) {
            if (row.get("id").asText().equals(companyId)) {
                return row;
            }
        }
        throw new AssertionError("no company " + companyId);
    }

    void logged(String personId, String kind, String outcome, Duration ago) {
        db.update("""
                INSERT INTO app_lm_person_note (workspace_id, person_id, kind, outcome, body, author_user_id, occurred_at)
                SELECT ?::uuid, ?::uuid, ?, ?, 'Spoke about the year ahead', user_id, ?
                FROM app_lm_workspace_member WHERE workspace_id = ?::uuid ORDER BY joined_at LIMIT 1""",
                workspaceId, personId, kind, outcome, Timestamp.from(Instant.now().minus(ago)), workspaceId);
    }
}
