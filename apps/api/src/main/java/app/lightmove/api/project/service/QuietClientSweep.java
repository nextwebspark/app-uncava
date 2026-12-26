package app.lightmove.api.project.service;

import app.lightmove.api.core.tenant.EveryWorkspace;
import app.lightmove.api.project.repository.ClientRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.Period;
import java.time.ZoneOffset;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/** A year without a live search makes an active client a past one. A plain update run twice changes nothing more. */
@Slf4j
@Component
@RequiredArgsConstructor
public class QuietClientSweep {

    private static final Period QUIET_AFTER = Period.ofMonths(12);

    private final EveryWorkspace workspaces;
    private final ClientRepository clients;
    private final TransactionTemplate transactions;
    private final Clock clock;

    @Scheduled(cron = "0 50 3 * * *", zone = "UTC")
    public void scheduledPass() {
        retireAt(clock.instant());
    }

    public int retireAt(Instant now) {
        Instant cutoff = now.atOffset(ZoneOffset.UTC).minus(QUIET_AFTER).toInstant();
        int retired = workspaces.sum(workspaces.liveIds(), workspaceId -> retireIn(workspaceId, cutoff, now));
        if (retired > 0) {
            log.info("Marked {} clients as past, with no live search since {}", retired, cutoff);
        }
        return retired;
    }

    private int retireIn(UUID workspaceId, Instant cutoff, Instant now) {
        Integer retired = transactions.execute(status -> clients.retireQuietClients(workspaceId, cutoff, now));
        return retired == null ? 0 : retired;
    }
}
