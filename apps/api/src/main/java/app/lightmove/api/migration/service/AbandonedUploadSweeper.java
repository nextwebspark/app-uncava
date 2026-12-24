package app.lightmove.api.migration.service;

import app.lightmove.api.core.config.LightMoveProperties;
import app.lightmove.api.core.storage.service.DocumentStore;
import app.lightmove.api.core.tenant.WorkspaceScope;
import app.lightmove.api.migration.constant.BundleState;
import app.lightmove.api.migration.constant.DiscardReason;
import app.lightmove.api.migration.model.DiscardedBundle;
import app.lightmove.api.migration.model.HeldBundle;
import app.lightmove.api.migration.model.Migration;
import app.lightmove.api.migration.repository.MigrationRepository;
import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.Nullable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Throws away an upload nobody finished: a closed tab leaves part of a firm's export stored, and an upload cannot be
 * resumed. Also deletes the stored parts of an upload already thrown away whose deletion did not reach the bucket.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AbandonedUploadSweeper {

    private final MigrationRepository migrations;
    private final MigrationBundleDiscard bundles;
    private final DocumentStore store;
    private final TransactionTemplate transactions;
    private final LightMoveProperties properties;
    private final Clock clock;

    @Scheduled(fixedDelayString = "PT1H", initialDelayString = "PT10M")
    public void scheduledSweep() {
        sweepAt(clock.instant());
    }

    public void sweepAt(Instant now) {
        Instant idleSince = now.minus(properties.migration().abandonedUploadAfter());
        for (Migration migration : migrations.withAbandonedUpload(idleSince)) {
            try {
                sweep(migration, idleSince);
            } catch (IOException | RuntimeException failed) {
                log.warn("The abandoned upload of migration {} could not be deleted; it is tried again: {}",
                        migration.id(), failed.getClass().getName());
            }
        }
    }

    private void sweep(Migration migration, Instant idleSince) throws IOException {
        UUID uploadId = WorkspaceScope.call(migration.firmWorkspaceId(), () -> closeAbandoned(migration, idleSince));
        if (uploadId == null) {
            return;
        }
        store.deletePrefix(migration.uploadPrefix(uploadId));
        migrations.forgetClosedUpload(migration.id(), uploadId);
    }

    /** The upload whose stored parts are to go; null when a part, a finish or a new upload arrived first. */
    private @Nullable UUID closeAbandoned(Migration migration, Instant idleSince) {
        DiscardedBundle discarded = transactions.execute(status -> {
            HeldBundle held = migrations.lockBundle(migration.id()).orElse(null);
            return held != null && migrations.isUploadAbandoned(migration.id(), idleSince)
                    ? bundles.discard(migration, held)
                    : null;
        });
        if (discarded == null) {
            return null;
        }
        if (discarded.held().state() != BundleState.NONE) {
            bundles.record(migration, discarded, DiscardReason.ABANDONED, null, null);
            log.info("The abandoned upload of migration {} was thrown away", migration.id());
        }
        return discarded.held().uploadId();
    }
}
