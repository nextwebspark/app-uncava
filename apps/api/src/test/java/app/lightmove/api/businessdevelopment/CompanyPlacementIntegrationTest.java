package app.lightmove.api.businessdevelopment;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.IntegrationTest;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** Placements: filed by a candidate marked Placed or typed in, and the off-limits year each one sets. */
@IntegrationTest
class CompanyPlacementIntegrationTest extends CompaniesFlowSupport {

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
    }

    @Test
    @DisplayName("an erased person leaves the placement's role and dates, with no name on them")
    void anErasureKeepsTheHistory() throws Exception {
        addAt(positionId, "Omar Haddad", "placed");
        db.update("DELETE FROM app_lm_person WHERE workspace_id = ?::uuid", workspaceId);

        JsonNode placement = detail(companyId).at("/placements/0");
        assertThat(placement.get("personName").isNull()).isTrue();
        assertThat(placement.get("roleTitle").asText()).isEqualTo("Group CFO");
        assertThat(ok(admin, "/api/v1/business-development/people").size()).isZero();
    }

    private static LocalDate today() {
        return LocalDate.now(ZoneOffset.UTC);
    }
}
