package app.lightmove.api.core.time.service;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.core.time.model.DateTimePreferences;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class WorkspaceCalendarTest {

    @Test
    @DisplayName("late in the evening UTC it is already the next day at a Gulf workspace, and still this one in New York")
    void readsTheWorkspacesOwnDay() {
        assertThat(todayIn("Asia/Dubai")).isEqualTo(LocalDate.of(2026, 12, 26));
        assertThat(todayIn("America/New_York")).isEqualTo(LocalDate.of(2026, 12, 25));
    }

    private static LocalDate todayIn(String zone) {
        Clock clock = Clock.fixed(Instant.parse("2026-12-25T21:30:00Z"), ZoneOffset.UTC);
        DateTimePreferences preferences = new DateTimePreferences(ZoneId.of(zone),
                DateTimePreferences.STANDARD.dateFormat(), DateTimePreferences.STANDARD.timeFormat());
        return new WorkspaceCalendar(workspaceId -> preferences, clock).today(UUID.randomUUID());
    }
}
