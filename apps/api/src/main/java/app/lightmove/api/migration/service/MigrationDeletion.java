package app.lightmove.api.migration.service;

import app.lightmove.api.core.audit.constant.PlatformEventType;
import app.lightmove.api.core.audit.service.AuditService;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.core.storage.service.DocumentStore;
import app.lightmove.api.core.tenant.WorkspaceScope;
import app.lightmove.api.migration.constant.BundleState;
import app.lightmove.api.migration.constant.DiscardReason;
import app.lightmove.api.migration.model.DiscardedBundle;
import app.lightmove.api.migration.model.Migration;
import app.lightmove.api.migration.repository.MigrationRepository;
import app.lightmove.api.workspace.service.SandboxWorkspaces;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Deletes a migration with everything it holds of the firm: its export, its staged records and its sandbox. The stored
 * file goes before the migration's row, which is all that names it: a bucket that does not answer leaves a migration
 * with no export, to be deleted again. A check in progress stops at its next touch, so a wrong file need not wait for it.
 */
@Service
@RequiredArgsConstructor
public class MigrationDeletion {

    private final MigrationRepository migrations;
    private final MigrationService service;
    private final MigrationBundleDiscard bundles;
    private final SandboxWorkspaces sandboxes;
    private final DocumentStore store;
    private final TransactionTemplate transactions;
    private final AuditService audit;
    private final Clock clock;

    /** @throws ApiException {@code NOT_FOUND}, {@code CONFLICT} when another upload was started meanwhile */
    public void delete(UUID operatorId, UUID migrationId, HttpServletRequest httpRequest) {
        Migration migration = service.require(migrationId);
        DiscardedBundle discarded = WorkspaceScope.call(migration.firmWorkspaceId(), () -> transactions.execute(status ->
                bundles.discard(migration, service.lock(migrationId))));
        bundles.record(migration, discarded, DiscardReason.MIGRATION_DELETED, operatorId, httpRequest);
        try {
            store.deletePrefix(migration.bundlePrefix());
        } catch (IOException undeleted) {
            throw new UncheckedIOException("A migration's stored export could not be deleted", undeleted);
        }
        transactions.executeWithoutResult(status -> {
            if (service.lock(migrationId).state() != BundleState.NONE) {
                throw ApiException.of(ErrorCode.CONFLICT);
            }
            migrations.delete(migrationId);
            if (migration.sandboxWorkspaceId() != null) {
                sandboxes.deleteSandbox(migration.sandboxWorkspaceId(), clock.instant());
            }
        });
        audit.event(PlatformEventType.MIGRATION_DELETED)
                .actor(operatorId)
                .target("migration", migrationId)
                .detail("ref", migration.ref())
                .detail("firmWorkspaceId", migration.firmWorkspaceId().toString())
                .detailIfPresent("sandboxWorkspaceId",
                        migration.sandboxWorkspaceId() == null ? null : migration.sandboxWorkspaceId().toString())
                .detail("source", migration.source().name())
                .from(httpRequest)
                .record();
    }
}
