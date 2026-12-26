package app.lightmove.api.businessdevelopment;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.IntegrationTest;
import app.lightmove.api.candidate.model.SubjectAccessSection;
import app.lightmove.api.candidate.model.SubjectAccessSubject;
import app.lightmove.api.candidate.service.SubjectAccessContributor;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;

/** Placements: filed by a candidate marked Placed or typed in, and the off-limits year each one sets. */
@IntegrationTest
class CompanyPlacementIntegrationTest extends CompaniesFlowSupport {

    @Autowired List<SubjectAccessContributor> subjectAccess;

    private String companyId;
    private String positionId;

    @BeforeEach
    void anAgencyWithASearch() throws Exception {
        agency("Company Placement Partners");
        companyId = company("Meridian Utilities");
        positionId = positionAt(companyId, "Group CFO");
    }

    @Test
    @DisplayName("a candidate marked Placed is a placement at the company, off-limits for a year; moved off, neither holds")
    void placedAndTakenBack() throws Exception {
        String layla = add(positionId, "{\"fullName\":\"Layla Rahman\"}").get("id").asText();
        moveTo(positionId, layla, "placed");
        moveTo(positionId, layla, "placed");

        JsonNode detail = detail(companyId);
        assertThat(detail.get("placements").size()).isEqualTo(1);
        assertThat(detail.at("/placements/0/roleTitle").asText()).isEqualTo("Group CFO");
        assertThat(detail.at("/placements/0/personName").asText()).isEqualTo("Layla Rahman");
        assertThat(detail.at("/company/offLimits/until").asText()).isEqualTo(today().plusMonths(12).toString());
        assertThat(detail.at("/offLimitsTerm/placementRole").asText()).isEqualTo("Group CFO");
        JsonNode people = ok(admin, "/api/v1/business-development/people");
        assertThat(people.get(0).get("placedByUs").asBoolean()).isTrue();

        moveTo(positionId, layla, "engaged");
        JsonNode after = detail(companyId);
        assertThat(after.get("placements").size()).isZero();
        assertThat(after.at("/offLimitsTerm/mode").asText()).isEqualTo("WHILE_LIVE");
        assertThat(ok(admin, "/api/v1/business-development/people").size()).isZero();
    }

    @Test
    @DisplayName("a candidate added straight at Placed is a placement too")
    void addedAtPlaced() throws Exception {
        addAt(positionId, "Omar Haddad", "placed");
        assertThat(detail(companyId).get("placements").size()).isEqualTo(1);
    }

    @Test
    @DisplayName("moving the start date moves the off-limits year with it, until someone sets the term by hand")
    void theTermFollowsTheStartDate() throws Exception {
        addAt(positionId, "Omar Haddad", "placed");
        String placement = detail(companyId).at("/placements/0/id").asText();
        String url = COMPANIES + "/" + companyId + "/placements/" + placement;
        LocalDate start = today().minusMonths(2);

        JsonNode moved = body(write(admin, "PUT", url, """
                {"roleTitle":"Group CFO","startDate":"%s","guaranteeMonths":6}""".formatted(start)));
        assertThat(moved.at("/company/offLimits/until").asText()).isEqualTo(start.plusMonths(12).toString());
        assertThat(moved.at("/placements/0/guaranteeUntil").asText()).isEqualTo(start.plusMonths(6).toString());

        LocalDate agreed = today().plusMonths(20);
        write(admin, "PUT", COMPANIES + "/" + companyId + "/off-limits", """
                {"mode":"UNTIL","until":"%s","coversGroup":false}""".formatted(agreed));
        write(admin, "PUT", url, """
                {"roleTitle":"Group CFO","startDate":"%s","guaranteeMonths":6}""".formatted(today()));
        assertThat(row(companyId).at("/offLimits/until").asText()).isEqualTo(agreed.toString());
        assertThat(remove(admin, url).getResponse().getStatus()).isEqualTo(204);
        assertThat(row(companyId).at("/offLimits/until").asText()).isEqualTo(agreed.toString());
    }

    @Test
    @DisplayName("a placement that falls through leaves the year an earlier one set")
    void fallsBackToTheEarlierPlacement() throws Exception {
        addAt(positionId, "Omar Haddad", "placed");
        String first = detail(companyId).at("/placements/0/id").asText();
        LocalDate started = today().minusMonths(4);
        write(admin, "PUT", COMPANIES + "/" + companyId + "/placements/" + first, """
                {"roleTitle":"Group CFO","startDate":"%s","guaranteeMonths":12}""".formatted(started));
        String second = positionAt(companyId, "Group COO");
        String huda = add(second, "{\"fullName\":\"Huda Saleh\"}").get("id").asText();
        moveTo(second, huda, "placed");
        assertThat(row(companyId).at("/offLimits/until").asText()).isEqualTo(today().plusMonths(12).toString());

        moveTo(second, huda, "engaged");

        assertThat(row(companyId).at("/offLimits/until").asText()).isEqualTo(started.plusMonths(12).toString());
    }

    @Test
    @DisplayName("a candidate taken off the position takes the placement, the listing and the off-limits year with them")
    void removedFromThePosition() throws Exception {
        String omar = addAt(positionId, "Omar Haddad", "placed").get("id").asText();
        assertThat(detail(companyId).get("placements").size()).isEqualTo(1);

        assertThat(remove(admin, "/api/v1/projects/" + positionId + "/candidates/" + omar).getResponse().getStatus())
                .isEqualTo(204);

        JsonNode after = detail(companyId);
        assertThat(after.get("placements").size()).isZero();
        assertThat(after.at("/offLimitsTerm/mode").asText()).isEqualTo("WHILE_LIVE");
        assertThat(ok(admin, "/api/v1/business-development/people").size()).isZero();
    }

    @Test
    @DisplayName("a placement filed as an agency is taken back even after the workspace turned in-house")
    void takenBackAfterTheModeChanged() throws Exception {
        String omar = addAt(positionId, "Omar Haddad", "placed").get("id").asText();
        write(admin, "PUT", "/api/v1/workspace/mode", "{\"mode\":\"COMPANY\"}");
        moveTo(positionId, omar, "engaged");
        write(admin, "PUT", "/api/v1/workspace/mode", "{\"mode\":\"AGENCY\"}");

        assertThat(detail(companyId).get("placements").size()).isZero();
    }

    @Test
    @DisplayName("what was agreed by hand before a placement holds again once the placement falls through")
    void givesBackTheTermAgreedByHand() throws Exception {
        LocalDate agreed = today().plusMonths(2);
        for (String term : new String[] {"{\"mode\":\"UNTIL\",\"until\":\"%s\"}".formatted(agreed), "{\"mode\":\"NONE\"}"}) {
            write(admin, "PUT", COMPANIES + "/" + companyId + "/off-limits", term);
            String omar = addAt(positionId, "Omar Haddad", "placed").get("id").asText();
            assertThat(row(companyId).at("/offLimits/until").asText()).isEqualTo(today().plusMonths(12).toString());

            remove(admin, "/api/v1/projects/" + positionId + "/candidates/" + omar);

            JsonNode after = detail(companyId).get("offLimitsTerm");
            assertThat(term).contains("\"" + after.get("mode").asText() + "\"");
            assertThat(after.get("until").asText("")).isIn("", agreed.toString());
        }
        assertThat(row(companyId).get("offLimits").isNull()).isTrue();
    }

    @Test
    @DisplayName("a start date corrected to over a year ago ends the off-limits year with it")
    void aStartLongPastSetsNothing() throws Exception {
        addAt(positionId, "Omar Haddad", "placed");
        String placement = detail(companyId).at("/placements/0/id").asText();

        JsonNode moved = body(write(admin, "PUT", COMPANIES + "/" + companyId + "/placements/" + placement, """
                {"roleTitle":"Group CFO","startDate":"%s","guaranteeMonths":12}""".formatted(today().minusMonths(14))));

        assertThat(moved.at("/offLimitsTerm/mode").asText()).isEqualTo("WHILE_LIVE");
        assertThat(moved.at("/offLimitsTerm/placementRole").isNull()).isTrue();
        assertThat(moved.at("/company/offLimits/until").isNull()).isTrue();
    }

    @Test
    @DisplayName("a name already listed at the company is asked about, and either answer is taken")
    void asksAboutANamesake() throws Exception {
        String northgate = company("Northgate");
        String omar = person(northgate, "Omar Haddad", "DECISION_MAKER");
        String url = COMPANIES + "/" + northgate + "/placements";
        String placed = "{%s,\"roleTitle\":\"COO\",\"startDate\":\"2024-03-01\",\"guaranteeMonths\":12}";

        MvcResult asked = write(admin, "POST", url, placed.formatted("\"personName\":\"omar haddad\""));
        assertThat(codeOf(asked)).isEqualTo("CANDIDATE_POSSIBLE_DUPLICATE");
        assertThat(body(asked).at("/personIds/0").asText()).isEqualTo(omar);

        JsonNode same = body(write(admin, "POST", url, placed.formatted("\"personId\":\"" + omar + "\"")));
        assertThat(same.at("/placements/0/personId").asText()).isEqualTo(omar);
        assertThat(ok(admin, "/api/v1/business-development/people").size()).isEqualTo(1);
        write(admin, "POST", url, placed.formatted("\"personName\":\"Omar Haddad\",\"addAsNewPerson\":true"));
        assertThat(ok(admin, "/api/v1/business-development/people").size()).isEqualTo(2);
    }

    @Test
    @DisplayName("an earlier placement is typed in, sets off-limits only when asked, and sets nothing once its year is up")
    void typesInAnEarlierOne() throws Exception {
        String northgate = company("Northgate");
        String url = COMPANIES + "/" + northgate + "/placements";
        write(admin, "POST", url, """
                {"personName":"Huda Saleh","roleTitle":"COO","startDate":"%s","guaranteeMonths":12,"setOffLimits":false}"""
                .formatted(today().minusMonths(3)));
        assertThat(row(northgate).get("offLimits").isNull()).isTrue();
        write(admin, "POST", url, """
                {"personName":"Tariq Aziz","roleTitle":"CIO","startDate":"%s","guaranteeMonths":12,"setOffLimits":true}"""
                .formatted(today().minusMonths(30)));
        assertThat(row(northgate).get("offLimits").isNull()).isTrue();
        write(admin, "POST", url, """
                {"personName":"Mona Farah","roleTitle":"CHRO","startDate":"%s","guaranteeMonths":12,"setOffLimits":true}"""
                .formatted(today().minusMonths(3)));
        assertThat(row(northgate).at("/offLimits/until").asText()).isEqualTo(today().minusMonths(3).plusMonths(12)
                .toString());
        assertThat(detail(northgate).get("placements").size()).isEqualTo(3);

        JsonNode unnamed = body(write(admin, "POST", url, """
                {"roleTitle":"COO","startDate":"%s","guaranteeMonths":12}""".formatted(today())));
        assertThat(unnamed.at("/fieldErrors/personName").asText()).isNotEmpty();
    }

    @Test
    @DisplayName("a colleague not on the position sees the placement without its title")
    void hidesTheTitleOfAPositionTheyAreNotOn() throws Exception {
        addAt(positionId, "Omar Haddad", "placed");
        String sara = member("sara");

        JsonNode seen = ok(sara, COMPANIES + "/" + companyId);
        assertThat(seen.at("/placements/0/personName").asText()).isEqualTo("Omar Haddad");
        assertThat(seen.at("/placements/0/roleTitle").isNull()).isTrue();
        assertThat(seen.at("/offLimitsTerm/placementRole").isNull()).isTrue();

        String url = COMPANIES + "/" + companyId + "/placements/" + seen.at("/placements/0/id").asText();
        assertThat(write(sara, "PUT", url, """
                {"roleTitle":"Overwritten","startDate":"2026-01-01","guaranteeMonths":6}""").getResponse().getStatus())
                .isEqualTo(403);
        assertThat(remove(sara, url).getResponse().getStatus()).isEqualTo(403);
        assertThat(detail(companyId).at("/placements/0/roleTitle").asText()).isEqualTo("Group CFO");
        assertThat(write(researcherOn(positionId, "omar"), "PUT", url, """
                {"roleTitle":"Group CFO","startDate":"2026-01-01","guaranteeMonths":6}""").getResponse().getStatus())
                .as("a colleague on the position").isEqualTo(200);
    }

    @Test
    @DisplayName("an erased person leaves the placement's role and dates, with no name on them")
    void anErasureKeepsTheHistory() throws Exception {
        String omar = addAt(positionId, "Omar Haddad", "placed").get("personId").asText();
        assertThat(write(admin, "POST", "/api/v1/candidates/" + omar + "/erase", "{\"confirmName\":\"Omar Haddad\"}")
                .getResponse().getStatus()).isEqualTo(200);

        JsonNode placement = detail(companyId).at("/placements/0");
        assertThat(placement.get("personName").isNull()).isTrue();
        assertThat(placement.get("roleTitle").asText()).isEqualTo("Group CFO");
        assertThat(ok(admin, "/api/v1/business-development/people").size()).isZero();
    }

    @Test
    @DisplayName("a subject access export says which companies list the person and where they were placed")
    void isInTheSubjectAccessExport() throws Exception {
        String omar = addAt(positionId, "Omar Haddad", "placed").get("personId").asText();
        SubjectAccessContributor companies = subjectAccess.stream()
                .filter(contributor -> contributor.tables().contains("app_lm_placement")).findFirst().orElseThrow();

        inWorkspace(() -> {
            List<SubjectAccessSection> held = companies.contributionOf(new SubjectAccessSubject(
                    UUID.fromString(workspaceId), UUID.fromString(omar), List.of())).sections();
            assertThat(held).extracting(SubjectAccessSection::key).containsExactly("companies", "placements");
            assertThat(held.getFirst().rows()).singleElement().satisfies(listed -> assertThat(listed)
                    .containsEntry("company_name", "Meridian Utilities").containsEntry("decision_role", "OTHER")
                    .doesNotContainKey("workspace_id"));
            assertThat(held.getLast().rows()).singleElement().satisfies(placed -> assertThat(placed)
                    .containsEntry("company_name", "Meridian Utilities").containsEntry("role_title", "Group CFO")
                    .containsKey("start_date").doesNotContainKey("sets_off_limits"));
        });
    }
}
