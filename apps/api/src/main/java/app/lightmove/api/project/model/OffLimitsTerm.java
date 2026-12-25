package app.lightmove.api.project.model;

import app.lightmove.api.project.constant.OffLimitsMode;
import java.time.LocalDate;
import org.springframework.modulith.NamedInterface;

/** How long a company is off-limits for sourcing, and whether for its whole group. */
@NamedInterface(name = "api", propagate = false)
public record OffLimitsTerm(OffLimitsMode mode, LocalDate until, boolean coversGroup) {

    public static final OffLimitsTerm NONE = new OffLimitsTerm(OffLimitsMode.NONE, null, false);

    public OffLimitsTerm {
        if ((mode == OffLimitsMode.UNTIL) != (until != null)) {
            throw new IllegalArgumentException("Only an off-limits term with a date carries one");
        }
    }

    public static OffLimitsTerm whileLive(boolean coversGroup) {
        return new OffLimitsTerm(OffLimitsMode.WHILE_LIVE, null, coversGroup);
    }

    public static OffLimitsTerm until(LocalDate until, boolean coversGroup) {
        return new OffLimitsTerm(OffLimitsMode.UNTIL, until, coversGroup);
    }

    /**
     * The last day is still off-limits, and so is every day of a live search: a date agreed for the last placement
     * never opens the company up while the next search is running.
     */
    public boolean isRunning(boolean hasLivePosition, LocalDate today) {
        return switch (mode) {
            case NONE -> false;
            case WHILE_LIVE -> hasLivePosition;
            case UNTIL -> hasLivePosition || !until.isBefore(today);
        };
    }
}
