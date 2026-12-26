package app.lightmove.api.businessdevelopment;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.ApolloUniverse;
import app.lightmove.api.IntegrationTest;
import app.lightmove.api.project.service.QuietClientSweep;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;

/** The Companies page: adding and editing a company, the people at it, and what it says about contact with them. */
@IntegrationTest
class CompaniesFlowIntegrationTest extends CompaniesFlowSupport {

    @Autowired QuietClientSweep sweep;

    @BeforeEach
    void anAgency() throws Exception {
        agency("Companies Flow Partners");
    }

    @Test
    @DisplayName("a company picked from the database is added with its own facts, owned by whoever is named")
    void addsFromTheDatabase() throws Exception {
        ApolloUniverse universe = new ApolloUniverse(db);
        universe.reset();
        universe.company("a1", "Meridian Utilities").industry("utilities").country("UAE").city("Abu Dhabi")
                .employees(9000).website("https://www.meridian.ae/about").insert();
        String owner = ok(admin, "/api/v1/auth/me").get("id").asText();

        MvcResult added = write(admin, "POST", COMPANIES, """
                {"apolloAccountId":"a1","industry":"utilities","relationship":"ACTIVE_CLIENT","clientSince":"2025-01-15",
                 "ownerUserId":"%s","groupName":"Meridian Group"}""".formatted(owner));

        assertThat(added.getResponse().getStatus()).isEqualTo(201);
        JsonNode company = body(added).get("company");
        assertThat(company.get("name").asText()).isEqualTo("Meridian Utilities");
        assertThat(company.get("city").asText()).isEqualTo("Abu Dhabi");
        assertThat(company.get("domain").asText()).isEqualTo("meridian.ae");
        assertThat(company.get("relationship").asText()).isEqualTo("ACTIVE_CLIENT");
        assertThat(company.get("clientSince").asText()).isEqualTo("2025-01-15");
        assertThat(company.get("groupName").asText()).isEqualTo("Meridian Group");
        assertThat(company.at("/owner/name").asText()).isEqualTo("Alok Kumar");
        assertThat(company.get("offLimits").isNull()).isTrue();

        JsonNode edited = body(write(admin, "PUT", COMPANIES + "/" + company.get("id").asText(), """
                {"name":"Meridian Utilities","relationship":"ACTIVE_CLIENT","website":"elsewhere.com","country":"Oman"}"""));
        assertThat(edited.at("/company/domain").asText()).as("the database's own").isEqualTo("meridian.ae");

        MvcResult again = write(admin, "POST", COMPANIES, """
                {"apolloAccountId":"a1","relationship":"PROSPECT"}""");
        assertThat(codeOf(again)).isEqualTo("CLIENT_ALREADY_EXISTS");
        assertThat(body(again).get("clientId").asText()).isEqualTo(company.get("id").asText());
    }

    @Test
    @DisplayName("editing writes every field the dialog holds, and a prospect keeps no client-since date")
    void edits() throws Exception {
        String id = company("Northgate", ",\"website\":\"northgate.com\",\"industry\":\"retail\",\"city\":\"Dubai\"");

        MvcResult edited = write(admin, "PUT", COMPANIES + "/" + id, """
                {"name":"Northgate Holding","industry":"","city":"Riyadh","relationship":"PROSPECT",
                 "clientSince":"2024-05-01","country":"Saudi Arabia","website":"https://www.northgate.sa/en"}""");

        assertThat(edited.getResponse().getStatus()).isEqualTo(200);
        JsonNode company = body(edited).get("company");
        assertThat(company.get("name").asText()).isEqualTo("Northgate Holding");
        assertThat(company.get("industry").isNull()).isTrue();
        assertThat(company.get("city").asText()).isEqualTo("Riyadh");
        assertThat(company.get("clientSince").isNull()).isTrue();
        assertThat(company.get("owner").isNull()).isTrue();
        assertThat(company.get("domain").asText()).isEqualTo("northgate.sa");
        assertThat(company.get("country").asText()).isEqualTo("Saudi Arabia");
    }

    @Test
    @DisplayName("a company cannot take a name already held, a client-since date ahead of today or an owner off the team")
    void refusesABadEdit() throws Exception {
        company("Alpha");
        String beta = company("Beta");
        String edit = """
                {"name":"%s","relationship":"ACTIVE_CLIENT","clientSince":%s,"ownerUserId":%s}""";

        assertThat(codeOf(write(admin, "PUT", COMPANIES + "/" + beta, edit.formatted("alpha", null, null))))
                .isEqualTo("CLIENT_ALREADY_EXISTS");
        JsonNode future = body(write(admin, "PUT", COMPANIES + "/" + beta,
                edit.formatted("Beta", "\"" + today().plusDays(3) + "\"", null)));
        assertThat(future.at("/fieldErrors/clientSince").asText()).isNotEmpty();
        JsonNode stranger = body(write(admin, "PUT", COMPANIES + "/" + beta,
                edit.formatted("Beta", null, "\"00000000-0000-0000-0000-000000000001\"")));
        assertThat(stranger.at("/fieldErrors/ownerUserId").asText()).isNotEmpty();
    }

    @Test
    @DisplayName("someone added at a company is listed there and stays out of the Candidates page")
    void addsAPerson() throws Exception {
        String id = company("Northgate");
        MvcResult added = write(admin, "POST", COMPANIES + "/" + id + "/people", """
                {"fullName":"Omar Haddad","title":"Group CEO","decisionRole":"DECISION_MAKER",
                 "email":" Omar@Northgate.com ","phone":"+971501234567"}""");
        assertThat(added.getResponse().getStatus()).isEqualTo(201);
        JsonNode omar = body(added);
        assertThat(omar.get("hasEmail").asBoolean()).isTrue();
        assertThat(omar.get("hasPhone").asBoolean()).isTrue();
        assertThat(omar.get("placedByUs").asBoolean()).isFalse();

        assertThat(row(id).get("decisionMakerNames").get(0).asText()).isEqualTo("Omar Haddad");
        assertThat(row(id).get("decisionMakerCount").asInt()).isEqualTo(1);
        assertThat(ok(admin, "/api/v1/business-development/people").size()).isEqualTo(1);
        assertThat(ok(admin, "/api/v1/candidates").get("totalCount").asInt()).isZero();
        assertThat(ok(admin, "/api/v1/candidates/count").get("count").asInt()).isZero();
        JsonNode record = ok(admin, "/api/v1/candidates/" + omar.get("personId").asText());
        assertThat(record.get("companyName").asText()).isEqualTo("Northgate");

        String personUrl = COMPANIES + "/" + id + "/people/" + omar.get("personId").asText();
        assertThat(body(write(admin, "PATCH", personUrl, "{\"decisionRole\":\"CHAMPION\"}")).get("decisionRole")
                .asText()).isEqualTo("CHAMPION");
        assertThat(remove(admin, personUrl).getResponse().getStatus()).isEqualTo(204);
        assertThat(ok(admin, "/api/v1/business-development/people").size()).isZero();
        assertThat(ok(admin, "/api/v1/candidates").at("/people/0/personId").asText())
                .as("listed at no company, they are found among the candidates").isEqualTo(omar.get("personId").asText());
        assertThat(ok(admin, "/api/v1/candidates/count").get("count").asInt()).isEqualTo(1);
    }

    @Test
    @DisplayName("an archived company still says who the team knew there")
    void anArchivedCompanyKeepsItsPeople() throws Exception {
        String id = company("Northgate");
        person(id, "Omar Haddad", "DECISION_MAKER");
        archiveCompany(id, "Northgate");

        assertThat(ok(admin, "/api/v1/business-development/people").at("/0/companyId").asText()).isEqualTo(id);
    }

    @Test
    @DisplayName("someone the firm already knows as a candidate is linked by email, never added twice")
    void linksACandidate() throws Exception {
        String id = company("Northgate");
        String search = positionAt(company("Elsewhere"), "CFO");
        add(search, """
                {"fullName":"Layla Rahman","email":"layla@example-mail.com"}""");

        JsonNode layla = body(write(admin, "POST", COMPANIES + "/" + id + "/people", """
                {"fullName":"Layla Rahman","email":"layla@example-mail.com","decisionRole":"INFLUENCER"}"""));

        assertThat(db.queryForObject("SELECT count(*) FROM app_lm_person WHERE workspace_id = ?::uuid", Integer.class,
                workspaceId)).isEqualTo(1);
        assertThat(ok(admin, "/api/v1/candidates").get("totalCount").asInt()).isEqualTo(1);
        assertThat(layla.get("hasEmail").asBoolean()).isTrue();
    }

    @Test
    @DisplayName("a second person of the same name at the company is asked about, and either answer is taken")
    void asksAboutANamesake() throws Exception {
        String id = company("Northgate");
        String omar = person(id, "Omar Haddad", "DECISION_MAKER");

        MvcResult asked = write(admin, "POST", COMPANIES + "/" + id + "/people", """
                {"fullName":"omar haddad","decisionRole":"OTHER"}""");
        assertThat(codeOf(asked)).isEqualTo("CANDIDATE_POSSIBLE_DUPLICATE");
        assertThat(body(asked).get("personIds").get(0).asText()).isEqualTo(omar);

        JsonNode same = body(write(admin, "POST", COMPANIES + "/" + id + "/people", """
                {"fullName":"Omar Haddad","decisionRole":"CHAMPION","existingPersonId":"%s"}""".formatted(omar)));
        assertThat(same.get("personId").asText()).isEqualTo(omar);
        assertThat(same.get("decisionRole").asText()).isEqualTo("CHAMPION");
        JsonNode other = body(write(admin, "POST", COMPANIES + "/" + id + "/people", """
                {"fullName":"Omar Haddad","decisionRole":"OTHER","addAsNewPerson":true}"""));
        assertThat(other.get("personId").asText()).isNotEqualTo(omar);
    }

    @Test
    @DisplayName("contact is read off the people's own history: a call that rang out is none, a shared meeting is one")
    void readsContact() throws Exception {
        String id = company("Northgate");
        String omar = person(id, "Omar Haddad", "DECISION_MAKER");
        String sara = person(id, "Sara Malik", "INFLUENCER");
        assertThat(row(id).get("lastContact").isNull()).isTrue();
        assertThat(row(id).get("goneQuiet").asBoolean()).isFalse();

        logged(omar, "MEETING", null, Duration.ofDays(400));
        Instant shared = Instant.now().minus(Duration.ofDays(120));
        for (String person : new String[] {omar, sara}) {
            db.update("""
                    INSERT INTO app_lm_person_note (workspace_id, person_id, kind, body, author_user_id, occurred_at)
                    SELECT ?::uuid, ?::uuid, 'MEETING', 'Met both', user_id, ? FROM app_lm_workspace_member
                    WHERE workspace_id = ?::uuid""", workspaceId, person, Timestamp.from(shared), workspaceId);
        }
        logged(omar, "CALL", "NO_ANSWER", Duration.ofDays(2));

        assertThat(row(id).get("meetingsInYear").asInt()).isEqualTo(1);
        assertThat(row(id).at("/lastContact/kind").asText()).isEqualTo("MEETING");
        assertThat(row(id).get("goneQuiet").asBoolean()).isTrue();
        assertThat(detail(id).at("/colleagues/0/meetings").asInt()).isEqualTo(2);
        assertThat(detail(id).at("/colleagues/0/colleague/name").asText()).isEqualTo("Alok Kumar");

        logged(sara, "CALL", "CONNECTED", Duration.ofDays(1));
        assertThat(row(id).get("goneQuiet").asBoolean()).isFalse();
        JsonNode activity = ok(admin, COMPANIES + "/" + id + "/activity");
        assertThat(activity.size()).isEqualTo(4);
        assertThat(activity.get(0).get("personName").asText()).isEqualTo("Sara Malik");
        assertThat(activity.get(0).get("kind").asText()).isEqualTo("CALL");
        assertThat(activity.toString()).doesNotContain("Met both", "Spoke about");
    }

    @Test
    @DisplayName("a term over the whole group flags every company in it; taking a company out frees it")
    void groupOffLimits() throws Exception {
        String holding = company("Meridian Holding", ",\"website\":\"meridian.ae\"");
        String utilities = company("Meridian Utilities");
        String stranger = company("Northgate");
        JsonNode grouped = body(write(admin, "PUT", COMPANIES + "/" + holding + "/group", """
                {"groupName":"Meridian Group","companyIds":["%s"]}""".formatted(utilities)));
        assertThat(grouped.at("/company/groupName").asText()).isEqualTo("Meridian Group");

        LocalDate until = today().plusDays(30);
        JsonNode termed = body(write(admin, "PUT", COMPANIES + "/" + holding + "/off-limits", """
                {"mode":"UNTIL","until":"%s","coversGroup":true,"reason":"Agreed with the chair"}""".formatted(until)));
        assertThat(termed.at("/company/offLimits/until").asText()).isEqualTo(until.toString());
        assertThat(termed.at("/company/offLimits/endingSoon").asBoolean()).isTrue();
        assertThat(termed.at("/offLimitsTerm/reason").asText()).isEqualTo("Agreed with the chair");

        assertThat(row(utilities).at("/offLimits/groupCompanyName").asText()).isEqualTo("Meridian Holding");
        assertThat(row(stranger).get("offLimits").isNull()).isTrue();
        JsonNode flagged = ok(admin, "/api/v1/business-development/off-limits");
        assertThat(flagged.size()).isEqualTo(2);
        assertThat(flagged.get(0).get("domain").asText()).isEqualTo("meridian.ae");

        write(admin, "PUT", COMPANIES + "/" + holding + "/group", """
                {"groupName":"Meridian Group","companyIds":[]}""");
        assertThat(row(utilities).get("offLimits").isNull()).isTrue();
        assertThat(row(utilities).get("groupName").isNull()).isTrue();
    }

    @Test
    @DisplayName("an archived company stays in its group when the group is saved, and takes its new name")
    void anArchivedCompanyStaysInItsGroup() throws Exception {
        String holding = company("Meridian Holding");
        String utilities = company("Meridian Utilities", ",\"groupName\":\"Meridian\"");
        write(admin, "PUT", COMPANIES + "/" + holding + "/group", """
                {"groupName":"Meridian","companyIds":["%s"]}""".formatted(utilities));
        archiveCompany(utilities, "Meridian Utilities");

        write(admin, "PUT", COMPANIES + "/" + holding + "/group", """
                {"groupName":"Meridian Group","companyIds":[]}""");

        assertThat(row(utilities).get("groupName").asText()).isEqualTo("Meridian Group");
    }

    @Test
    @DisplayName("an off-limits date must be given and must not have passed")
    void refusesAPassedDate() throws Exception {
        String id = company("Northgate");
        for (String until : new String[] {"null", "\"" + today().minusDays(1) + "\""}) {
            JsonNode refused = body(write(admin, "PUT", COMPANIES + "/" + id + "/off-limits", """
                    {"mode":"UNTIL","until":%s,"coversGroup":false}""".formatted(until)));
            assertThat(refused.at("/fieldErrors/until").asText()).isNotEmpty();
        }
    }

    @Test
    @DisplayName("a position makes a prospect an active client, off-limits while the search is live and no longer")
    void aPositionMakesAnActiveClient() throws Exception {
        String id = company("Northgate");
        String position = positionAt(id, "CFO");

        assertThat(row(id).get("relationship").asText()).isEqualTo("ACTIVE_CLIENT");
        assertThat(row(id).get("clientSince").asText()).isEqualTo(today().toString());
        assertThat(row(id).get("offLimits").isNull()).isFalse();
        assertThat(row(id).at("/offLimits/until").isNull()).isTrue();

        db.update("UPDATE app_lm_project SET archived_at = now(), archived_by = created_by WHERE id = ?::uuid", position);
        assertThat(row(id).get("offLimits").isNull()).isTrue();
    }

    @Test
    @DisplayName("a year without a live search makes an active client a past one")
    void quietClientsBecomePast() throws Exception {
        String id = company("Northgate");
        String position = positionAt(id, "CFO");
        Instant now = Instant.now();
        sweep.retireAt(now.plus(Duration.ofDays(800)));
        assertThat(row(id).get("relationship").asText()).as("its search is still live").isEqualTo("ACTIVE_CLIENT");

        db.update("UPDATE app_lm_project SET archived_at = now(), archived_by = created_by WHERE id = ?::uuid", position);
        sweep.retireAt(now.plus(Duration.ofDays(300)));
        assertThat(row(id).get("relationship").asText()).isEqualTo("ACTIVE_CLIENT");
        sweep.retireAt(now.plus(Duration.ofDays(400)));
        assertThat(row(id).get("relationship").asText()).isEqualTo("PAST_CLIENT");
    }

    @Test
    @DisplayName("a company marked an active client by hand stays one for a year, however old its last search")
    void aStatusSetByHandStands() throws Exception {
        String id = company("Northgate");
        String position = positionAt(id, "CFO");
        db.update("UPDATE app_lm_project SET archived_at = now() - interval '3 years', archived_by = created_by "
                + "WHERE id = ?::uuid", position);
        for (String status : new String[] {"PAST_CLIENT", "ACTIVE_CLIENT"}) {
            write(admin, "PUT", COMPANIES + "/" + id, """
                    {"name":"Northgate","relationship":"%s"}""".formatted(status));
        }

        sweep.retireAt(Instant.now().plus(Duration.ofDays(300)));
        assertThat(row(id).get("relationship").asText()).isEqualTo("ACTIVE_CLIENT");
        sweep.retireAt(Instant.now().plus(Duration.ofDays(400)));
        assertThat(row(id).get("relationship").asText()).isEqualTo("PAST_CLIENT");
    }

    @Test
    @DisplayName("a status changed on its own keeps every other fact, and Undo brings back a client-since date")
    void changesTheStatusAlone() throws Exception {
        String id = company("Northgate", ",\"city\":\"Dubai\",\"groupName\":\"North Group\"");
        write(admin, "PUT", COMPANIES + "/" + id + "/status", """
                {"relationship":"ACTIVE_CLIENT","clientSince":"2024-05-01"}""");

        JsonNode past = body(write(admin, "PUT", COMPANIES + "/" + id + "/status", """
                {"relationship":"PAST_CLIENT"}""")).get("company");
        assertThat(past.get("relationship").asText()).isEqualTo("PAST_CLIENT");
        assertThat(past.get("clientSince").asText()).isEqualTo("2024-05-01");
        assertThat(past.get("city").asText()).isEqualTo("Dubai");
        assertThat(past.get("groupName").asText()).isEqualTo("North Group");

        write(admin, "PUT", COMPANIES + "/" + id + "/status", """
                {"relationship":"PROSPECT"}""");
        assertThat(row(id).get("clientSince").isNull()).as("a prospect has never been a client").isTrue();
        write(admin, "PUT", COMPANIES + "/" + id + "/status", """
                {"relationship":"PAST_CLIENT","clientSince":"2024-05-01"}""");
        assertThat(row(id).get("clientSince").asText()).isEqualTo("2024-05-01");

        assertThat(codeOf(write(admin, "PUT", COMPANIES + "/" + id + "/status", """
                {"relationship":"ACTIVE_CLIENT","clientSince":"%s"}""".formatted(today().plusDays(3)))))
                .isEqualTo("VALIDATION_FAILED");
        assertThat(body(write(admin, "PUT", COMPANIES + "/" + id + "/status", "{}"))
                .at("/fieldErrors/relationship").asText()).isEqualTo("Choose a status");
        assertThat(codeOf(write(admin, "PUT", COMPANIES + "/00000000-0000-0000-0000-000000000001/status", """
                {"relationship":"PROSPECT"}"""))).isEqualTo("NOT_FOUND");
    }

    @Test
    @DisplayName("an owner is set and cleared on its own, and is always somebody on the team")
    void setsTheOwnerAlone() throws Exception {
        String saraId = ok(member("sara"), "/api/v1/auth/me").get("id").asText();
        String id = company("Northgate", ",\"city\":\"Dubai\"");
        String owner = COMPANIES + "/" + id + "/owner";

        JsonNode owned = body(write(admin, "PUT", owner, "{\"ownerUserId\":\"" + saraId + "\"}")).get("company");
        assertThat(owned.at("/owner/name").asText()).isEqualTo("sara");
        assertThat(owned.get("city").asText()).isEqualTo("Dubai");

        JsonNode stranger = body(write(admin, "PUT", owner,
                "{\"ownerUserId\":\"00000000-0000-0000-0000-000000000001\"}"));
        assertThat(stranger.at("/fieldErrors/ownerUserId").asText()).isNotEmpty();
        assertThat(row(id).at("/owner/name").asText()).isEqualTo("sara");

        write(admin, "PUT", owner, "{\"ownerUserId\":null}");
        assertThat(row(id).get("owner").isNull()).isTrue();
    }

    @Test
    @DisplayName("a colleague who leaves the firm owns no company any more")
    void aLeaverOwnsNothing() throws Exception {
        String sara = member("sara");
        String saraId = ok(sara, "/api/v1/auth/me").get("id").asText();
        String id = company("Northgate", ",\"ownerUserId\":\"" + saraId + "\"");
        assertThat(row(id).at("/owner/name").asText()).isEqualTo("sara");

        assertThat(remove(admin, "/api/v1/members/" + memberIdOf(admin, "sara@" + domain)).getResponse().getStatus())
                .isLessThan(300);
        assertThat(row(id).get("owner").isNull()).isTrue();
    }
}
