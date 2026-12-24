package app.lightmove.api.migration.service;

import app.lightmove.api.core.concurrent.service.ClaimedJobDrainer;
import app.lightmove.api.core.config.LightMoveProperties;
import app.lightmove.api.migration.constant.BundleState;
import app.lightmove.api.migration.model.CheckClaim;
import app.lightmove.api.migration.model.MigrationCheckQueued;
import app.lightmove.api.migration.repository.MigrationRepository;
import jakarta.annotation.PreDestroy;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.Nullable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Checks uploaded bundles on a thread of its own ({@link ClaimedJobDrainer}), one at a time on each instance: a check
 * reads up to 2 GB three times and takes minutes, which the scheduler's shared threads must never wait on. Migrations
 * are console data, so the claim needs no workspace; staging opens the firm's. A check that stops on a storage or
 * database error is taken again shortly, and one an instance leaves as it shuts down at once. Taken three times
 * without finishing it is given up as failed, and the operator uploads the file again.
 */
@Slf4j
@Component
public class MigrationCheckWorker {

    static final int MAX_ATTEMPTS = 3;
    static final Duration RETRY_DELAY = Duration.ofMinutes(1);

    private final MigrationRepository migrations;
    private final MigrationBundleCheck check;
    private final LightMoveProperties properties;
    private final Clock clock;
    private final ClaimedJobDrainer<CheckClaim> drainer;
    private volatile @Nullable CheckClaim held;

    MigrationCheckWorker(MigrationRepository migrations, MigrationBundleCheck check, LightMoveProperties properties,
                         Clock clock) {
        this.migrations = migrations;
        this.check = check;
        this.properties = properties;
        this.clock = clock;
        this.drainer = new ClaimedJobDrainer<>("migration-check", this::claimNext, this::work,
                () -> migrations.isCheckWaiting(staleBefore(), MAX_ATTEMPTS));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void queued(MigrationCheckQueued queued) {
        wake();
    }

    /** Hands the look for a waiting check to the worker's thread and returns: the scheduler's threads are shared. */
    @Scheduled(fixedDelayString = "${lightmove.migration.check-tick}",
            initialDelayString = "${lightmove.migration.check-tick}")
    public void wake() {
        drainer.wake();
    }

    /** No check is running here: what a test waits for. */
    public boolean isIdle() {
        return drainer.isIdle();
    }

    private Optional<CheckClaim> claimNext() {
        Instant staleBefore = staleBefore();
        migrations.giveUpStaleChecks(staleBefore, MAX_ATTEMPTS);
        return migrations.claimCheck(staleBefore, MAX_ATTEMPTS);
    }

    private void work(CheckClaim claim) {
        held = claim;
        try {
            check.check(claim);
        } catch (RuntimeException failed) {
            if (drainer.isShuttingDown()) {
                return;
            }
            // The class only, never the message: a failed insert's message can quote the record it carried.
            log.warn("Migration {} check attempt {} of {} failed: {}", claim.migrationId(), claim.attempt(),
                    MAX_ATTEMPTS, failed.getClass().getName());
            if (claim.attempt() >= MAX_ATTEMPTS) {
                migrations.finishCheck(claim, BundleState.FAILED, null, null);
            } else {
                migrations.releaseCheck(claim, staleBefore().plus(RETRY_DELAY));
            }
        } finally {
            held = null;
        }
    }

    private Instant staleBefore() {
        return clock.instant().minus(properties.migration().checkStaleAfter());
    }

    /** Read before the thread is stopped, which lets go of it; released from here, as that thread is interrupted. */
    @PreDestroy
    void stop() {
        CheckClaim left = held;
        drainer.stop();
        if (left != null) {
            migrations.releaseCheck(left, Instant.EPOCH);
        }
    }
}
