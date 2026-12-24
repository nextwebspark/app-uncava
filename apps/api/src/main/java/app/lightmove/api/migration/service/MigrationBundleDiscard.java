package app.lightmove.api.migration.service;

import app.lightmove.api.core.audit.constant.PlatformEventType;
import app.lightmove.api.core.audit.service.AuditService;
import app.lightmove.api.migration.constant.BundleState;
import app.lightmove.api.migration.constant.DiscardReason;
import app.lightmove.api.migration.model.DiscardedBundle;
import app.lightmove.api.migration.model.HeldBundle;
import app.lightmove.api.migration.model.Migration;
import app.lightmove.api.migration.repository.MigrationPartRepository;
import app.lightmove.api.migration.repository.MigrationRepository;
import app.lightmove.api.migration.repository.StagedRecordRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Throwing a firm's export away, whoever asks: a new upload, the migration's deletion or the sweep. */
@Component
@RequiredArgsConstructor
public class MigrationBundleDiscard {

    private final MigrationRepository migrations;
    private final MigrationPartRepository parts;
    private final StagedRecordRepository staged;
    private final AuditService audit;

    /**
     * Deletes what the export staged and closes its upload, under the migration's row lock and in the firm's
     * {@code WorkspaceScope}. The upload's id stays: it is where its stored parts are, until the caller deletes them.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public DiscardedBundle discard(Migration migration, HeldBundle held) {
        int stagedRecords = staged.deleteAll(migration.firmWorkspaceId(), migration.id());
        parts.deleteAll(migration.id());
        migrations.closeUpload(migration.id());
        return new DiscardedBundle(held, stagedRecords);
    }

    /** Once it has committed. Nothing is written where there was no export to throw away. */
    public void record(Migration migration, DiscardedBundle discarded, DiscardReason reason, @Nullable UUID operatorId,
                       @Nullable HttpServletRequest httpRequest) {
        if (discarded.held().state() == BundleState.NONE) {
            return;
        }
        audit.event(PlatformEventType.MIGRATION_BUNDLE_DISCARDED)
                .actor(operatorId)
                .target("migration", migration.id())
                .reason(reason.name())
                .detail("ref", migration.ref())
                .detail("bundleState", discarded.held().state().name())
                .detailIfPresent("sizeBytes", discarded.held().sizeBytes())
                .detail("stagedRecords", discarded.stagedRecords())
                .from(httpRequest)
                .record();
    }
}
