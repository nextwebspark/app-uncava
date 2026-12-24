package app.lightmove.api.publicapi.capability;

import app.lightmove.api.outreach.dto.TimeSpanResponse;
import app.lightmove.api.publicapi.dto.PublicTimeSpan;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** The stretches of working time a calendar leaves free, from now on. */
final class FreeTimes {

    private static final Comparator<TimeSpanResponse> SOONEST_FIRST = Comparator.comparing(TimeSpanResponse::start);

    private FreeTimes() {}

    static List<PublicTimeSpan> within(List<TimeSpanResponse> workingHours, List<TimeSpanResponse> busy, Instant now) {
        List<TimeSpanResponse> busySoonestFirst = busy.stream().sorted(SOONEST_FIRST).toList();
        return workingHours.stream()
                .sorted(SOONEST_FIRST)
                .flatMap(working -> freeDuring(working, busySoonestFirst, now).stream())
                .toList();
    }

    private static List<PublicTimeSpan> freeDuring(TimeSpanResponse working, List<TimeSpanResponse> busySoonestFirst,
                                                   Instant now) {
        List<PublicTimeSpan> free = new ArrayList<>();
        Instant freeFrom = later(working.start(), now);
        for (TimeSpanResponse taken : busySoonestFirst) {
            if (!taken.start().isBefore(working.end())) {
                break;
            }
            if (taken.start().isAfter(freeFrom)) {
                free.add(new PublicTimeSpan(freeFrom, taken.start()));
            }
            freeFrom = later(freeFrom, taken.end());
        }
        if (freeFrom.isBefore(working.end())) {
            free.add(new PublicTimeSpan(freeFrom, working.end()));
        }
        return free;
    }

    private static Instant later(Instant one, Instant other) {
        return one.isAfter(other) ? one : other;
    }
}
