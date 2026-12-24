package app.lightmove.api.publicapi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.lightmove.api.FixtureJdbc;
import app.lightmove.api.IntegrationTest;
import app.lightmove.api.RecordingMailboxGateway;
import app.lightmove.api.mcp.McpFlowSupport;
import app.lightmove.api.outreach.model.GrantedMailbox;
import jakarta.servlet.http.Cookie;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;

/**
 * Book a call over the public API and MCP, through the capability the drawer's service sits under: free times from the
 * caller's own calendar, one invite per Idempotency-Key to an address on file, and a call moved or cancelled by the one
 * whose calendar holds it. A workspace key holds no calendar, so it books only for a member it names.
 */
@IntegrationTest
class PublicApiMeetingsIntegrationTest extends McpFlowSupport {

    private static final String MAILBOX = "alok.calendar@firm.example";

    @Autowired RecordingMailboxGateway gateway;
    @Autowired @FixtureJdbc JdbcTemplate db;

    @BeforeEach
    void clearGateway() {
        gateway.clear();
    }

    @Test
    @DisplayName("a personal key finds free times, books once per key to the first address on file, then moves and "
            + "cancels the call")
    void booksMovesAndCancels() throws Exception {
        Firm firm = firm();
        String key = keyOf(firm.admin, "meetings:write");
        String meetings = meetingsOf(firm);

        JsonNode slots = expect(get(meetings + "/slots").param("from", tomorrow().toString()).param("days", "7"),
                key, null, 200);
        assertThat(slots.get("free")).isNotEmpty();
        Instant start = Instant.parse(slots.get("free").get(0).get("start").asText());

        String booking = newMeeting(start, null);
        String meetingId = expect(post(meetings).header("Idempotency-Key", "call-1"), key, booking, 201)
                .get("meetingId").asText();
        assertThat(expect(post(meetings).header("Idempotency-Key", "call-1"), key, booking, 201)
                .get("meetingId").asText()).as("the retry sends no second invite").isEqualTo(meetingId);
        assertThat(gateway.created()).hasSize(1);
        assertThat(gateway.created().getFirst().inviteeAddress()).isEqualTo("layla@" + domain);

        JsonNode upcoming = expect(get(meetings), key, null, 200).get("upcoming");
        assertThat(upcoming).hasSize(1);
        assertThat(upcoming.get(0).get("id").asText()).isEqualTo(meetingId);
        assertThat(upcoming.get(0).get("changeable").asBoolean()).isTrue();
        assertThat(upcoming.get(0).has("inviteAddress")).isFalse();

        // A second key of the same owner: the test profile allows a key five requests a minute.
        String changer = keyOf(firm.admin, "meetings:write");
        Instant later = start.plus(Duration.ofMinutes(30));
        expect(put(meetings + "/" + meetingId), changer, "{\"startsAt\":\"%s\",\"minutes\":30}".formatted(later),
                204);
        assertThat(gateway.moves()).hasSize(1);
        expect(delete(meetings + "/" + meetingId), changer, null, 204);
        assertThat(gateway.cancelled()).hasSize(1);
        assertThat(expect(get(meetings), changer, null, 200).get("upcoming")).isEmpty();
    }

    @Test
    @DisplayName("an address not on file is refused, a read key books nothing, and a workspace key books only for a "
            + "member it names")
    void keepsTheDrawersRules() throws Exception {
        Firm firm = firm();
        String meetings = meetingsOf(firm);
        Instant start = tomorrow().atTime(11, 0).atZone(mailboxZone()).toInstant();

        String key = keyOf(firm.admin, "meetings:write");
        assertThat(expect(post(meetings), key, newMeeting(start, "someone@elsewhere.example"), 400).get("code")
                .asText()).isEqualTo("OUTREACH_ADDRESS_NOT_ON_FILE");
        String reader = keyOf(firm.admin, "meetings:read");
        assertThat(expect(post(meetings), reader, newMeeting(start, null), 403).get("requiredScope").asText())
                .isEqualTo("meetings:write");

        String workspaceKey = serviceKeyOf(firm.admin, "meetings:write");
        assertThat(expect(get(meetings), workspaceKey, null, 200).get("upcoming")).isEmpty();
        assertThat(expect(post(meetings), workspaceKey, newMeeting(start, null), 400).get("code").asText())
                .isEqualTo("API_KEY_ON_BEHALF_OF_REQUIRED");
        expect(post(meetings).header("Uncava-On-Behalf-Of", firm.adminUserId), workspaceKey, newMeeting(start, null),
                201);
        assertThat(gateway.created()).hasSize(1);
    }

    @Test
    @DisplayName("an AI app finds a time, books the call and lists it; a workspace key is told to use a personal one")
    void overMcp() throws Exception {
        Firm firm = firm();
        allowWrites(firm.admin, false, true);
        String key = keyOf(firm.admin, "meetings:write", "mcp:use");

        JsonNode slots = resultOf(tool(key, "uncava_find_meeting_slots", """
                {"positionId":"%s","candidateId":"%s","from":"%s","days":7}"""
                .formatted(firm.projectId, firm.candidateId, tomorrow())));
        String start = slots.get("free").get(0).get("start").asText();
        JsonNode booked = resultOf(tool(key, "uncava_book_meeting", """
                {"positionId":"%s","candidateId":"%s","startsAt":"%s","minutes":30,"video":"google_meet",
                 "title":"Call with Layla Haddad","idempotency_key":"mcp-call-1"}"""
                .formatted(firm.projectId, firm.candidateId, start)));
        assertThat(gateway.created()).hasSize(1);
        assertThat(resultOf(tool(key, "uncava_list_meetings", """
                {"positionId":"%s","candidateId":"%s"}""".formatted(firm.projectId, firm.candidateId)))
                .get("upcoming").get(0).get("id").asText()).isEqualTo(booked.get("meetingId").asText());
        assertThat(resultOf(tool(key, "uncava_cancel_meeting", """
                {"positionId":"%s","candidateId":"%s","meetingId":"%s"}"""
                .formatted(firm.projectId, firm.candidateId, booked.get("meetingId").asText())))
                .get("change").asText()).isEqualTo("cancelled");

        String workspaceKey = serviceKeyOf(firm.admin, "meetings:write", "mcp:use");
        assertThat(refusalOf(tool(workspaceKey, "uncava_book_meeting", """
                {"positionId":"%s","candidateId":"%s","startsAt":"%s","minutes":30,"video":"none",
                 "title":"Call with Layla Haddad"}""".formatted(firm.projectId, firm.candidateId, start))))
                .contains("personal key");
    }

    private record Firm(String admin, String adminUserId, String projectId, String candidateId) {}

    private Firm firm() throws Exception {
        gateway.grant(new GrantedMailbox("grant-" + domain, MAILBOX, "google"));
        String admin = adminOf(domain);
        String projectId = project(admin, "Chief Financial Officer");
        String slug = "layla-haddad-" + System.nanoTime();
        String candidateId = body(mvc.perform(post("/api/v1/projects/" + projectId + "/candidates")
                        .header("Authorization", "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Layla Haddad","title":"Chief Financial Officer","employerName":"ACWA Power",
                                 "linkedinUrl":"https://www.linkedin.com/in/%s","email":"layla@%s"}"""
                                .formatted(slug, domain)))
                .andExpect(status().isCreated()).andReturn()).get("id").asText();
        connectMailbox(admin);
        allowWrites(admin, true, false);
        return new Firm(admin, db.queryForObject("select id::text from app_lm_user where email = ?", String.class,
                "alok@" + domain), projectId, candidateId);
    }

    private void connectMailbox(String admin) throws Exception {
        MvcResult started = mvc.perform(post("/api/v1/outreach/mailbox/connect").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"provider\":\"google\"}"))
                .andExpect(status().isOk())
                .andReturn();
        URI authorization = URI.create(body(started).get("authorizationUrl").asText());
        String state = UriComponentsBuilder.fromUri(authorization).build().getQueryParams().getFirst("state");
        Cookie cookie = started.getResponse().getCookie("lm_mailbox_connect");
        mvc.perform(get("/api/v1/outreach/mailbox/callback").param("state", state).param("code", "code-1")
                        .cookie(cookie))
                .andExpect(status().isFound());
    }

    /** Tomorrow in the mailbox's own zone: never too soon to book, and the recorded calendar starts empty. */
    private LocalDate tomorrow() {
        return LocalDate.now(mailboxZone()).plusDays(1);
    }

    private ZoneId mailboxZone() {
        return ZoneId.of(db.queryForObject("select time_zone from app_lm_mailbox_connection where user_id = "
                + "(select id from app_lm_user where email = ?)", String.class, "alok@" + domain));
    }

    private static String meetingsOf(Firm firm) {
        return "/api/v1/public/projects/" + firm.projectId + "/candidates/" + firm.candidateId + "/meetings";
    }

    private static String newMeeting(Instant start, String inviteAddress) {
        return """
                {"startsAt":"%s","minutes":30,"video":"google_meet","title":"Call with Layla Haddad"%s}"""
                .formatted(start, inviteAddress == null ? "" : ",\"inviteAddress\":\"" + inviteAddress + "\"");
    }

    private JsonNode expect(MockHttpServletRequestBuilder request, String key, String json, int expected)
            throws Exception {
        request.header("Authorization", "Bearer " + key);
        if (json != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json);
        }
        MvcResult answered = mvc.perform(request).andReturn();
        assertThat(answered.getResponse().getStatus()).as(answered.getResponse().getContentAsString())
                .isEqualTo(expected);
        return expected == 204 ? null : body(answered);
    }

    private void allowWrites(String admin, boolean publicApi, boolean mcp) throws Exception {
        mvc.perform(put("/api/v1/workspace/external-writes").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"publicApi\":%s,\"mcp\":%s}".formatted(publicApi, mcp)))
                .andExpect(status().isOk());
    }
}
