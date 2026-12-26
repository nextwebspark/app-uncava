package app.lightmove.api.project;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * V293 and V294: what a firm already holds becomes its Companies page. A client's positions say where it stands, whoever
 * made the record owns it while they are still here, and an agency's placed candidates are its placements. Its own
 * container, stopped at V292 to seed.
 */
class CompanyRelationshipsMigrationTest {

    private static final UUID HERE = UUID.fromString("00000000-0000-0000-0000-0000000004a1");
    private static final UUID LEFT = UUID.fromString("00000000-0000-0000-0000-0000000004a2");
    private static final UUID AGENCY = UUID.fromString("00000000-0000-0000-0000-0000000004b1");
    private static final UUID IN_HOUSE = UUID.fromString("00000000-0000-0000-0000-0000000004b2");

    @Test
    @DisplayName("clients take their standing, owner and placements from what the firm already recorded")
    void readsWhatTheFirmAlreadyHolds() throws Exception {
        try (PostgreSQLContainer postgres = new PostgreSQLContainer(DockerImageName.parse("postgres:16-alpine"))) {
            postgres.start();
            migrateTo(postgres, "292");
            try (Connection connection = connect(postgres); Statement statement = connection.createStatement()) {
                seed(statement);
            }

            migrateTo(postgres, "294");

            try (Connection connection = connect(postgres); Statement statement = connection.createStatement()) {
                assertThat(strings(statement, """
                        SELECT name || '|' || relationship || '|' || off_limits_mode || '|'
                               || coalesce((client_since = current_date - 900)::text, 'never')
                               || '|' || (relationship_set_at < now() - interval '2 years')
                        FROM app_lm_client ORDER BY name"""))
                        .containsExactly(
                                "In-house unit|ACTIVE_CLIENT|WHILE_LIVE|true|true",
                                "Live|ACTIVE_CLIENT|WHILE_LIVE|true|true",
                                "Never worked for|PROSPECT|NONE|never|false",
                                "Recently closed|ACTIVE_CLIENT|WHILE_LIVE|true|true",
                                "Went quiet|PAST_CLIENT|WHILE_LIVE|true|false");
                assertThat(strings(statement, "SELECT name FROM app_lm_client WHERE owner_user_id IS NULL"))
                        .as("made by someone who has left").containsExactly("Went quiet");
                assertThat(strings(statement, """
                        SELECT client.name || '|' || person.full_name || '|' || placement.role_title || '|'
                               || (placement.start_date = current_date - 40) || '|' || placement.sets_off_limits
                               || '|' || listed.decision_role || '|' || (listed.listed_by_placement_id = placement.id)
                        FROM app_lm_placement placement
                        JOIN app_lm_client client ON client.id = placement.client_id
                        JOIN app_lm_person person ON person.id = placement.person_id
                        JOIN app_lm_company_person listed ON listed.client_id = client.id AND listed.person_id = person.id"""))
                        .as("the agency's one placed candidate, and none of the in-house firm's")
                        .containsExactly("Recently closed|Placed Person|Chief Financial Officer|true|false|OTHER|true");
            }
        }
    }

    private static void seed(Statement statement) throws SQLException {
        for (UUID user : List.of(HERE, LEFT)) {
            statement.execute("INSERT INTO app_lm_user (id, email, full_name) VALUES ('%s', '%s@example.com', 'Seed User')"
                    .formatted(user, user));
        }
        statement.execute("""
                INSERT INTO app_lm_workspace (id, name, slug, email_domain, created_by, mode)
                VALUES ('%s', 'Agency', 'agency', 'example.com', '%s', 'AGENCY'),
                       ('%s', 'In-house', 'in-house', 'example.com', '%s', 'COMPANY')"""
                .formatted(AGENCY, HERE, IN_HOUSE, HERE));
        for (UUID workspace : List.of(AGENCY, IN_HOUSE)) {
            statement.execute("SELECT app_lm_seed_candidate_pipeline('%s')".formatted(workspace));
            statement.execute("INSERT INTO app_lm_workspace_member (workspace_id, user_id, status) VALUES ('%s', '%s', 'ACTIVE')"
                    .formatted(workspace, HERE));
        }
        client(statement, AGENCY, "Never worked for", HERE);
        position(statement, AGENCY, client(statement, AGENCY, "Live", HERE), "MAPPING", 500);
        UUID recent = position(statement, AGENCY, client(statement, AGENCY, "Recently closed", HERE), "CLOSED", 40);
        position(statement, AGENCY, client(statement, AGENCY, "Went quiet", LEFT), "CLOSED", 500);
        UUID inHouse = position(statement, IN_HOUSE, client(statement, IN_HOUSE, "In-house unit", HERE), "CLOSED", 40);
        candidate(statement, AGENCY, recent, "Placed Person", "placed");
        candidate(statement, AGENCY, recent, "Somebody Else", "engaged");
        candidate(statement, IN_HOUSE, inHouse, "Placed In-house", "placed");
    }

    private static UUID client(Statement statement, UUID workspace, String name, UUID createdBy) throws SQLException {
        UUID id = UUID.randomUUID();
        statement.execute("""
                INSERT INTO app_lm_client (id, workspace_id, name, created_by, created_at)
                VALUES ('%s', '%s', '%s', '%s', now() - interval '900 days')""".formatted(id, workspace, name, createdBy));
        return id;
    }

    private static UUID position(Statement statement, UUID workspace, UUID client, String stage, int lastTouchedDaysAgo)
            throws SQLException {
        UUID id = UUID.randomUUID();
        statement.execute("""
                INSERT INTO app_lm_project (id, workspace_id, client_id, position_title, stage, created_by, created_at,
                                            updated_at)
                VALUES ('%s', '%s', '%s', 'Chief Financial Officer', '%s', '%s', now() - interval '900 days',
                        now() - interval '%d days')""".formatted(id, workspace, client, stage, HERE, lastTouchedDaysAgo));
        return id;
    }

    private static void candidate(Statement statement, UUID workspace, UUID position, String name, String status)
            throws SQLException {
        UUID person = UUID.randomUUID();
        statement.execute("""
                INSERT INTO app_lm_person (id, workspace_id, full_name, source, created_by)
                VALUES ('%s', '%s', '%s', 'MANUAL', '%s')""".formatted(person, workspace, name, HERE));
        statement.execute("""
                INSERT INTO app_lm_project_candidate (project_id, person_id, source, added_by, status_id, status_changed_at)
                SELECT '%s', '%s', 'MANUAL', '%s', id, now() - interval '40 days'
                FROM app_lm_workspace_candidate_status WHERE workspace_id = '%s' AND key = '%s'"""
                .formatted(position, person, HERE, workspace, status));
    }

    private static List<String> strings(Statement statement, String sql) throws SQLException {
        try (ResultSet rows = statement.executeQuery(sql)) {
            List<String> values = new ArrayList<>();
            while (rows.next()) {
                values.add(rows.getString(1));
            }
            return values;
        }
    }

    private static void migrateTo(PostgreSQLContainer postgres, String target) {
        Flyway.configure()
                .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .placeholders(Map.of("iam_user", ""))
                .target(target)
                .load()
                .migrate();
    }

    private static Connection connect(PostgreSQLContainer postgres) throws SQLException {
        return DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
    }
}
