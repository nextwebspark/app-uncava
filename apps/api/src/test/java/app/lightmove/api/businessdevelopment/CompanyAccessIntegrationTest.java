package app.lightmove.api.businessdevelopment;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.IntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Who reaches business development: an agency's staff, and nobody else — not in-house, not a client, not a stranger. */
@IntegrationTest
class CompanyAccessIntegrationTest extends CompaniesFlowSupport {

    private static final String PERSON = """
            {"fullName":"Omar Haddad","decisionRole":"OTHER"}""";
    private static final String EDIT = """
            {"name":"Taken","relationship":"PROSPECT"}""";
    private static final String TERM = """
            {"mode":"NONE","coversGroup":false}""";
    private static final String GROUP = """
            {"companyIds":[]}""";
    private static final String PLACEMENT = """
            {"personName":"Omar Haddad","roleTitle":"CFO","startDate":"2026-01-01","guaranteeMonths":12}""";

    @Test
    @DisplayName("an in-house workspace gets a 404 from every route, its admin included")
    void inHouseReachesNone() throws Exception {
        firm("In House Firm");
        String client = body(write(admin, "POST", "/api/v1/clients", "{\"customName\":\"Retail Banking\"}")).get("id")
                .asText();

        assertThat(read(admin, COMPANIES).getResponse().getStatus()).isEqualTo(404);
        assertThat(read(admin, "/api/v1/business-development/people").getResponse().getStatus()).isEqualTo(404);
        assertThat(read(admin, "/api/v1/business-development/off-limits").getResponse().getStatus()).isEqualTo(404);
        assertEveryCompanyRouteAnswers(admin, client, 404);
    }

    @Test
    @DisplayName("a client representative is refused every route")
    void aRepresentativeReachesNone() throws Exception {
        agency("Company Access Partners");
        String id = company("Northgate");
        String representative = clientRepresentative(admin, "Rana Client", "rana@client-" + domain);

        assertThat(read(representative, COMPANIES).getResponse().getStatus()).isEqualTo(403);
        assertThat(read(representative, "/api/v1/business-development/people").getResponse().getStatus())
                .isEqualTo(403);
        assertThat(read(representative, "/api/v1/business-development/off-limits").getResponse().getStatus())
                .isEqualTo(403);
        assertEveryCompanyRouteAnswers(representative, id, 403);
    }

    @Test
    @DisplayName("another agency's company answers 404 by its id, to a read and to every write")
    void anotherFirmsCompanyIsAStrangers() throws Exception {
        agency("Company Tenant Partners");
        String theirs = company("Northgate");
        String person = person(theirs, "Omar Haddad", "OTHER");

        String address = "sara@other-" + domain;
        createWorkspace(verifiedUser("Sara Malik", address), "Other Partners", "AGENCY");
        String stranger = login(address);
        assertEveryCompanyRouteAnswers(stranger, theirs, 404);
        String own = body(write(stranger, "POST", COMPANIES, "{\"name\":\"Mine\",\"relationship\":\"PROSPECT\"}"))
                .at("/company/id").asText();
        assertThat(write(stranger, "POST", COMPANIES + "/" + own + "/people", """
                {"fullName":"Omar Haddad","decisionRole":"OTHER","existingPersonId":"%s"}""".formatted(person))
                .getResponse().getStatus()).isEqualTo(404);
        assertThat(write(stranger, "PUT", COMPANIES + "/" + own + "/group", """
                {"groupName":"Ours","companyIds":["%s"]}""".formatted(theirs)).getResponse().getStatus())
                .isEqualTo(404);
    }

    private void assertEveryCompanyRouteAnswers(String token, String companyId, int status) throws Exception {
        String url = COMPANIES + "/" + companyId;
        String unknown = "00000000-0000-0000-0000-000000000001";
        assertThat(read(token, url).getResponse().getStatus()).isEqualTo(status);
        assertThat(read(token, url + "/activity").getResponse().getStatus()).isEqualTo(status);
        assertThat(write(token, "PUT", url, EDIT).getResponse().getStatus()).isEqualTo(status);
        assertThat(write(token, "PUT", url + "/status", "{\"relationship\":\"PROSPECT\"}").getResponse().getStatus())
                .isEqualTo(status);
        assertThat(write(token, "PUT", url + "/owner", "{\"ownerUserId\":null}").getResponse().getStatus())
                .isEqualTo(status);
        assertThat(write(token, "PUT", url + "/off-limits", TERM).getResponse().getStatus()).isEqualTo(status);
        assertThat(write(token, "PUT", url + "/group", GROUP).getResponse().getStatus()).isEqualTo(status);
        assertThat(write(token, "POST", url + "/people", PERSON).getResponse().getStatus()).isEqualTo(status);
        assertThat(write(token, "PATCH", url + "/people/" + unknown, "{\"decisionRole\":\"OTHER\"}").getResponse()
                .getStatus()).isEqualTo(status);
        assertThat(remove(token, url + "/people/" + unknown).getResponse().getStatus()).isEqualTo(status);
        assertThat(write(token, "POST", url + "/placements", PLACEMENT).getResponse().getStatus()).isEqualTo(status);
        assertThat(write(token, "PUT", url + "/placements/" + unknown, """
                {"roleTitle":"CFO","startDate":"2026-01-01","guaranteeMonths":12}""").getResponse().getStatus())
                .isEqualTo(status);
        assertThat(remove(token, url + "/placements/" + unknown).getResponse().getStatus()).isEqualTo(status);
    }
}
