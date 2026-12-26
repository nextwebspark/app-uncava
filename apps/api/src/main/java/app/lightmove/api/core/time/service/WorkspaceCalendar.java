package app.lightmove.api.core.time.service;

import java.time.Clock;
import java.time.LocalDate;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Which day it is at a workspace: a date typed or shown there is compared with this, never with UTC's. */
@Component
@RequiredArgsConstructor
public class WorkspaceCalendar {

    private final WorkspaceDateTimeDefaults defaults;
    private final Clock clock;

    public LocalDate today(UUID workspaceId) {
        return LocalDate.now(clock.withZone(defaults.workspaceDefaultsOf(workspaceId).zone()));
    }
}
