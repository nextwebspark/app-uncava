package app.lightmove.api.publicapi.capability;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.outreach.dto.TimeSpanResponse;
import app.lightmove.api.publicapi.dto.PublicTimeSpan;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** The free times a caller is offered: working hours, less what the calendar holds, never in the past. */
class MeetingCapabilitiesTest {

    private static final Instant NINE = Instant.parse("2026-12-23T09:00:00Z");

    @Test
    @DisplayName("busy stretches cut working hours into the free gaps between them, overlaps and edges included")
    void freeIsWorkingHoursLessBusy() {
        List<PublicTimeSpan> free = MeetingCapabilities.freeWithin(
                List.of(span(0, 8 * 60)),
                List.of(span(60, 120), span(90, 150), span(7 * 60, 9 * 60)),
                NINE.minusSeconds(3600));

        assertThat(free).containsExactly(at(0, 60), at(150, 7 * 60));
    }

    @Test
    @DisplayName("a working day already under way is offered from now, and one already over not at all")
    void neverOffersThePast() {
        List<PublicTimeSpan> free = MeetingCapabilities.freeWithin(
                List.of(span(-24 * 60, -16 * 60), span(0, 8 * 60)), List.of(), NINE.plusSeconds(2 * 3600));

        assertThat(free).containsExactly(at(120, 8 * 60));
    }

    private static TimeSpanResponse span(int fromMinute, int toMinute) {
        return new TimeSpanResponse(NINE.plusSeconds(fromMinute * 60L), NINE.plusSeconds(toMinute * 60L));
    }

    private static PublicTimeSpan at(int fromMinute, int toMinute) {
        return new PublicTimeSpan(NINE.plusSeconds(fromMinute * 60L), NINE.plusSeconds(toMinute * 60L));
    }
}
