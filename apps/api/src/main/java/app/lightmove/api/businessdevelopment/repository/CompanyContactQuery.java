package app.lightmove.api.businessdevelopment.repository;

import app.lightmove.api.businessdevelopment.constant.CompanyContactKind;
import app.lightmove.api.businessdevelopment.model.CompanyContactEvent;
import app.lightmove.api.businessdevelopment.model.CompanyContactSummary;
import app.lightmove.api.businessdevelopment.model.ColleagueContact;
import app.lightmove.api.businessdevelopment.model.PersonLastContact;
import app.lightmove.api.candidate.constant.NoteOutcome;
import app.lightmove.api.candidate.constant.PersonActivityKind;
import app.lightmove.api.candidate.constant.PersonNoteKind;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * When the team was last in touch with the people at a company, read off what the app already records about each of
 * them: a logged call, message or meeting, an email sent or answered, a meeting on a colleague's calendar. Dates and
 * kinds alone; what was said is the person's own notes, which this never reads.
 */
@Repository
@RequiredArgsConstructor
public class CompanyContactQuery {

    private static final List<String> CONTACT_NOTE_KINDS = Arrays.stream(PersonNoteKind.values())
            .filter(kind -> kind != PersonNoteKind.GENERAL).map(Enum::name).toList();
    private static final List<String> UNANSWERED = NoteOutcome.UNANSWERED.stream().map(Enum::name).toList();
    private static final List<String> EMAIL_KINDS =
            List.of(PersonActivityKind.EMAIL_SENT.name(), PersonActivityKind.EMAIL_REPLIED.name());

    /** A note about a meeting on the calendar is that meeting, counted once. */
    private static final String CONTACT = """
            WITH contact AS (
                SELECT link.client_id, link.person_id, note.author_user_id AS colleague_id, note.kind AS kind,
                       coalesce(note.occurred_at, note.created_at) AS happened_at
                FROM app_lm_company_person link
                JOIN app_lm_person_note note ON note.person_id = link.person_id
                WHERE link.workspace_id = :workspaceId AND note.deleted_at IS NULL AND note.meeting_id IS NULL
                  AND note.kind IN (:noteKinds) AND (note.outcome IS NULL OR note.outcome NOT IN (:unanswered))
                UNION ALL
                SELECT link.client_id, link.person_id, line.actor_user_id, 'EMAIL', line.occurred_at
                FROM app_lm_company_person link
                JOIN app_lm_person_activity line ON line.person_id = link.person_id
                WHERE link.workspace_id = :workspaceId AND line.kind IN (:emailKinds)
                UNION ALL
                SELECT link.client_id, link.person_id, meeting.user_id, 'MEETING', meeting.starts_at
                FROM app_lm_company_person link
                JOIN app_lm_person_meeting meeting ON meeting.person_id = link.person_id
                WHERE link.workspace_id = :workspaceId
            )
            """;

    private final NamedParameterJdbcTemplate jdbc;

    /** One line per company anyone has been in touch with. Three people in one meeting is one meeting. */
    public List<CompanyContactSummary> perCompany(UUID workspaceId, Instant now, Instant meetingsSince) {
        return jdbc.query(CONTACT + """
                SELECT client_id, max(happened_at) AS last_at,
                       (array_agg(kind ORDER BY happened_at DESC))[1] AS last_kind,
                       count(DISTINCT happened_at) FILTER (WHERE kind = 'MEETING' AND happened_at >= :since) AS meetings
                FROM contact WHERE happened_at <= :now GROUP BY client_id
                """, parameters(workspaceId, now).addValue("since", meetingsSince.atOffset(ZoneOffset.UTC)),
                (row, index) -> new CompanyContactSummary(row.getObject("client_id", UUID.class),
                        kindOf(row, "last_kind"), instantOf(row, "last_at"), row.getInt("meetings")));
    }

    public List<PersonLastContact> perPerson(UUID workspaceId, Instant now) {
        return jdbc.query(CONTACT + """
                SELECT DISTINCT ON (person_id) person_id, kind, happened_at
                FROM contact WHERE happened_at <= :now ORDER BY person_id, happened_at DESC
                """, parameters(workspaceId, now),
                (row, index) -> new PersonLastContact(row.getObject("person_id", UUID.class), kindOf(row, "kind"),
                        instantOf(row, "happened_at")));
    }

    /** Which colleagues know a company, those who have met its people most first. */
    public List<ColleagueContact> perColleague(UUID workspaceId, UUID companyId, Instant now) {
        return jdbc.query(CONTACT + """
                SELECT colleague_id, max(happened_at) AS last_at,
                       count(DISTINCT happened_at) FILTER (WHERE kind = 'MEETING') AS meetings
                FROM contact WHERE client_id = :companyId AND colleague_id IS NOT NULL AND happened_at <= :now
                GROUP BY colleague_id ORDER BY meetings DESC, last_at DESC
                """, parameters(workspaceId, now).addValue("companyId", companyId),
                (row, index) -> new ColleagueContact(row.getObject("colleague_id", UUID.class),
                        row.getInt("meetings"), instantOf(row, "last_at")));
    }

    public List<CompanyContactEvent> latest(UUID workspaceId, UUID companyId, Instant now, int limit) {
        return jdbc.query(CONTACT + """
                SELECT DISTINCT person_id, colleague_id, kind, happened_at
                FROM contact WHERE client_id = :companyId AND happened_at <= :now
                ORDER BY happened_at DESC, person_id LIMIT :limit
                """, parameters(workspaceId, now).addValue("companyId", companyId).addValue("limit", limit),
                (row, index) -> new CompanyContactEvent(row.getObject("person_id", UUID.class),
                        row.getObject("colleague_id", UUID.class), kindOf(row, "kind"), instantOf(row, "happened_at")));
    }

    private static MapSqlParameterSource parameters(UUID workspaceId, Instant now) {
        return new MapSqlParameterSource("workspaceId", workspaceId)
                .addValue("now", now.atOffset(ZoneOffset.UTC))
                .addValue("noteKinds", CONTACT_NOTE_KINDS)
                .addValue("unanswered", UNANSWERED)
                .addValue("emailKinds", EMAIL_KINDS);
    }

    private static CompanyContactKind kindOf(ResultSet row, String column) throws SQLException {
        return CompanyContactKind.valueOf(row.getString(column));
    }

    private static Instant instantOf(ResultSet row, String column) throws SQLException {
        return row.getTimestamp(column).toInstant();
    }
}
