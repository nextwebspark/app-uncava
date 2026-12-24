package app.lightmove.api.migration.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import app.lightmove.api.IntegrationTest;
import app.lightmove.api.core.audit.service.AuditService;
import app.lightmove.api.core.config.LightMoveProperties;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.core.storage.service.DocumentStore;
import app.lightmove.api.migration.dto.BundleUploadResponse;
import app.lightmove.api.migration.repository.MigrationPartRepository;
import app.lightmove.api.migration.repository.MigrationRepository;
import app.lightmove.api.migration.repository.StagedRecordRepository;
import app.lightmove.api.workspace.service.SandboxWorkspaces;
import app.lightmove.api.workspace.service.WorkspacePurge;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;

/** What the firm's export leaves behind once it is thrown away: nothing but the audit trail (docs/migration-console.md). */
@IntegrationTest
class MigrationDeletionIntegrationTest extends MigrationUploadSupport {

    @Autowired MigrationRepository migrations;
    @Autowired MigrationPartRepository parts;
    @Autowired StagedRecordRepository staged;
    @Autowired MigrationBundleDiscard bundles;
    @Autowired BundleValidator validator;
    @Autowired MigrationService service;
    @Autowired AbandonedUploadSweeper sweeper;
    @Autowired SandboxWorkspaces firms;
    @Autowired WorkspacePurge purge;
    @Autowired TransactionTemplate transactions;
    @Autowired ApplicationEventPublisher events;
    @Autowired AuditService audit;
    @Autowired LightMoveProperties properties;
    @Autowired Clock clock;

    @Test
    @DisplayName("a deleted migration takes its export, its staged people and its sandbox, and leaves its firm alone")
    void deletingAMigrationTakesEverythingItHeld() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "mistake");
        assertThat(stateAfterUpload(platform, id, GOOD)).isEqualTo("PASSED");
        String storedPart = storedPart(id);
        Map<String, Object> row = db.queryForMap(
                "SELECT firm_workspace_id, sandbox_workspace_id FROM app_lm_migration WHERE id = ?::uuid", id);

        assertThat(deleteMigration(platform, id)).isEqualTo(204);

        assertThat(isStored(storedPart)).isFalse();
        assertThat(stagedCount(id)).isZero();
        assertThat(statusOf(row.get("sandbox_workspace_id"))).isEqualTo("DELETED");
        assertThat(statusOf(row.get("firm_workspace_id"))).isEqualTo("ACTIVE");
        assertThat(mvc.perform(get(MIGRATIONS + "/" + id).header("Authorization", bearer(platform))).andReturn()
                .getResponse().getStatus()).isEqualTo(404);
        assertThat(deleteMigration(platform, id)).isEqualTo(404);
        Map<String, Object> discarded = discards(id).getFirst();
        assertThat(discarded).containsEntry("reason", "MIGRATION_DELETED").containsEntry("state", "PASSED")
                .containsEntry("staged", "1");
        assertThat(discarded.get("actor_user_id")).isNotNull();
        assertThat(auditCount(id, "MIGRATION_DELETED")).isEqualTo(1);

        purge.purgeDueAt(Instant.now());
        assertThat(db.queryForObject("SELECT purged_at IS NOT NULL FROM app_lm_workspace WHERE id = ?", Boolean.class,
                row.get("sandbox_workspace_id"))).as("nobody is owed a grace period").isTrue();
    }

    @Test
    @DisplayName("a bucket that does not answer leaves a migration with no export, which is deleted when asked again")
    void aFailedDeletionIsFinishedByTheNext() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "nobucket");
        stateAfterUpload(platform, id, GOOD);
        String storedPart = storedPart(id);
        MigrationDeletion failing = deletionOver(new Delegating(store) {
            @Override
            public long deletePrefix(String prefix) throws IOException {
                throw new IOException("the bucket did not answer");
            }
        });

        assertThatThrownBy(() -> failing.delete(operatorOf(id), UUID.fromString(id), null))
                .isInstanceOf(UncheckedIOException.class);

        assertThat(state(id)).isEqualTo("NONE");
        assertThat(stagedCount(id)).isZero();
        assertThat(isStored(storedPart)).isTrue();
        assertThat(deleteMigration(platform, id)).isEqualTo(204);
        assertThat(isStored(storedPart)).isFalse();
        assertThat(discards(id)).as("thrown away once").hasSize(1);
    }

    @Test
    @DisplayName("an upload started while the last export was being deleted keeps the migration, which says so")
    void anUploadStartedMeanwhileKeepsTheMigration() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "crossed");
        stateAfterUpload(platform, id, GOOD);
        MigrationDeletion crossed = deletionOver(new Delegating(store) {
            @Override
            public long deletePrefix(String prefix) throws IOException {
                long deleted = super.deletePrefix(prefix);
                uploadOver(store).start(operatorOf(id), UUID.fromString(id), "next.zip", 10, null);
                return deleted;
            }
        });

        assertThatThrownBy(() -> crossed.delete(operatorOf(id), UUID.fromString(id), null))
                .isInstanceOfSatisfying(ApiException.class,
                        refused -> assertThat(refused.getCode()).isEqualTo(ErrorCode.CONFLICT));

        assertThat(state(id)).isEqualTo("UPLOADING");
        assertThat(deleteMigration(platform, id)).isEqualTo(204);
    }

    @Test
    @DisplayName("a migration deleted while its export is checked stops the check, which stages nothing more")
    void deletingStopsARunningCheck() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "midcheck");
        stateAfterUpload(platform, id, GOOD);
        CountDownLatch reading = new CountDownLatch(1);
        CountDownLatch goOn = new CountDownLatch(1);
        MigrationCheckWorker slow = new MigrationCheckWorker(migrations, new MigrationBundleCheck(migrations, parts,
                staged, validator, firms, new Delegating(store) {
                    @Override
                    public InputStream open(String key) throws IOException {
                        InputStream part = super.open(key);
                        reading.countDown();
                        await(goOn);
                        return part;
                    }
                }, transactions), properties, clock);
        queue(id);
        slow.wake();
        assertThat(reading.await(10, TimeUnit.SECONDS)).isTrue();

        assertThat(deleteMigration(platform, id)).isEqualTo(204);
        goOn.countDown();
        waitUntilIdle(slow);

        assertThat(stagedCount(id)).isZero();
        assertThat(db.queryForObject("SELECT count(*) FROM app_lm_migration WHERE id = ?::uuid", Long.class, id))
                .isZero();
    }

    @Test
    @DisplayName("a part still arriving when its migration is deleted leaves no bytes behind")
    void aPartArrivingAsItsMigrationGoesIsNotKept() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "latepart");
        UUID uploadId = UUID.fromString(startUpload(platform, id, 10));
        AtomicReference<String> storedAt = new AtomicReference<>();
        MigrationBundleUpload late = uploadOver(new Delegating(store) {
            @Override
            public void put(String key, InputStream content, long size, String type) throws IOException {
                deletionOver(store).delete(operatorOf(id), UUID.fromString(id), null);
                super.put(key, content, size, type);
                storedAt.set(key);
            }
        });

        assertThatThrownBy(() -> late.storePart(UUID.fromString(id), uploadId, 0,
                new ByteArrayInputStream(new byte[10]))).isInstanceOfSatisfying(ApiException.class,
                refused -> assertThat(refused.getCode()).isEqualTo(ErrorCode.MIGRATION_UPLOAD_NOT_OPEN));

        assertThat(storedAt.get()).isNotNull();
        assertThat(isStored(storedAt.get())).isFalse();
    }

    @Test
    @DisplayName("an export a new upload replaces is on the audit trail, with how many of its records went; a first "
            + "upload replaces nothing")
    void replacingAnExportIsAudited() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "replaced");
        stateAfterUpload(platform, id, GOOD);
        assertThat(discards(id)).isEmpty();

        startUpload(platform, id, 10);

        assertThat(stagedCount(id)).isZero();
        assertThat(discards(id)).singleElement().satisfies(discarded -> assertThat(discarded)
                .containsEntry("reason", "REPLACED").containsEntry("state", "PASSED").containsEntry("staged", "1"));
    }

    @Test
    @DisplayName("a start that is slow to delete the last export's file never takes what the next upload staged")
    void aSlowStartLeavesTheNextUploadAlone() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "slowstart");
        stateAfterUpload(platform, id, GOOD);
        CountDownLatch deleting = new CountDownLatch(1);
        CountDownLatch goOn = new CountDownLatch(1);
        MigrationBundleUpload slow = uploadOver(new Delegating(store) {
            @Override
            public long deletePrefix(String prefix) throws IOException {
                deleting.countDown();
                await(goOn);
                return super.deletePrefix(prefix);
            }
        });
        UUID operator = operatorOf(id);
        CompletableFuture<BundleUploadResponse> first = CompletableFuture.supplyAsync(() ->
                slow.start(operator, UUID.fromString(id), "first.zip", 100, null));
        assertThat(deleting.await(10, TimeUnit.SECONDS)).isTrue();

        assertThat(stateAfterUpload(platform, id, GOOD)).isEqualTo("PASSED");
        goOn.countDown();
        first.get(30, TimeUnit.SECONDS);

        assertThat(stagedCount(id)).isEqualTo(1);
    }

    @Test
    @DisplayName("an upload nobody finished is thrown away a day after its last part, and not before")
    void anAbandonedUploadIsThrownAway() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "abandoned");
        String uploadId = startUpload(platform, id, 10);
        assertThat(putPart(platform, id, uploadId)).isEqualTo(204);
        String storedPart = storedPart(id);
        // Begun two days ago, its last part an hour ago.
        db.update("UPDATE app_lm_migration SET last_step_at = now() - interval '2 days' WHERE id = ?::uuid", id);
        db.update("UPDATE app_lm_migration_part SET stored_at = now() - interval '1 hour' WHERE migration_id = ?::uuid",
                id);

        sweeper.sweepAt(Instant.now());
        assertThat(state(id)).isEqualTo("UPLOADING");

        sweeper.sweepAt(Instant.now().plus(Duration.ofHours(24)));
        assertThat(state(id)).isEqualTo("NONE");
        assertThat(isStored(storedPart)).isFalse();
        assertThat(putPart(platform, id, uploadId)).isEqualTo(409);
        assertThat(discards(id)).singleElement().satisfies(discarded -> assertThat(discarded)
                .containsEntry("reason", "ABANDONED").containsEntry("state", "UPLOADING")
                .containsEntry("actor_user_id", null));
        assertThat(migrations.withAbandonedUpload(Instant.now())).as("done, so never looked at again")
                .noneMatch(migration -> migration.id().toString().equals(id));
    }

    @Test
    @DisplayName("a file whose deletion the bucket did not answer is deleted by the next sweep; a checked export stays")
    void theSweepFinishesAFailedDeletion() throws Exception {
        String platform = superAdmin();
        String kept = migration(platform, "kept");
        stateAfterUpload(platform, kept, GOOD);
        db.update("UPDATE app_lm_migration SET last_step_at = now() - interval '90 days' WHERE id = ?::uuid", kept);
        String id = migration(platform, "leftover");
        stateAfterUpload(platform, id, GOOD);
        String storedPart = storedPart(id);
        MigrationDeletion failing = deletionOver(new Delegating(store) {
            @Override
            public long deletePrefix(String prefix) throws IOException {
                throw new IOException("the bucket did not answer");
            }
        });
        assertThatThrownBy(() -> failing.delete(operatorOf(id), UUID.fromString(id), null))
                .isInstanceOf(UncheckedIOException.class);

        sweeper.sweepAt(Instant.now());

        assertThat(isStored(storedPart)).isFalse();
        assertThat(discards(id)).hasSize(1);
        assertThat(state(kept)).isEqualTo("PASSED");
        assertThat(stagedCount(kept)).isEqualTo(1);
    }

    private MigrationDeletion deletionOver(DocumentStore documents) {
        return new MigrationDeletion(migrations, service, bundles, firms, documents, transactions, audit, clock);
    }

    private MigrationBundleUpload uploadOver(DocumentStore documents) {
        return new MigrationBundleUpload(migrations, parts, bundles, service, firms, documents, transactions, events,
                audit, properties);
    }

    private int deleteMigration(String platform, String id) throws Exception {
        return mvc.perform(delete(MIGRATIONS + "/" + id).header("Authorization", bearer(platform))).andReturn()
                .getResponse().getStatus();
    }

    private String startUpload(String platform, String id, int size) throws Exception {
        JsonNode started = expect(201, postJson(platform, MIGRATIONS + "/" + id + "/uploads",
                "{\"fileName\":\"export.zip\",\"sizeBytes\":" + size + "}"));
        return started.get("uploadId").asString();
    }

    private int putPart(String platform, String id, String uploadId) throws Exception {
        MvcResult stored = mvc.perform(put(MIGRATIONS + "/" + id + "/uploads/" + uploadId + "/parts/0")
                .header("Authorization", bearer(platform)).contentType(MediaType.APPLICATION_OCTET_STREAM)
                .content(new byte[10])).andReturn();
        return stored.getResponse().getStatus();
    }

    private UUID operatorOf(String id) {
        return db.queryForObject("SELECT created_by_user_id FROM app_lm_migration WHERE id = ?::uuid", UUID.class, id);
    }

    private String storedPart(String id) {
        return db.queryForObject("SELECT storage_key FROM app_lm_migration_part WHERE migration_id = ?::uuid",
                String.class, id);
    }

    private boolean isStored(String key) {
        try (InputStream part = store.open(key)) {
            return part != null;
        } catch (IOException missing) {
            return false;
        }
    }

    private String statusOf(Object workspaceId) {
        return db.queryForObject("SELECT status FROM app_lm_workspace WHERE id = ?", String.class, workspaceId);
    }

    private List<Map<String, Object>> discards(String id) {
        return db.queryForList("""
                SELECT actor_user_id, metadata ->> 'reason' AS reason, metadata ->> 'bundleState' AS state,
                       metadata ->> 'stagedRecords' AS staged
                  FROM app_lm_audit_event
                 WHERE event_type = 'MIGRATION_BUNDLE_DISCARDED' AND target_id = ?""", id);
    }

    private long auditCount(String id, String type) {
        return db.queryForObject("SELECT count(*) FROM app_lm_audit_event WHERE target_id = ? AND event_type = ?",
                Long.class, id, type);
    }

    private static void await(CountDownLatch latch) {
        try {
            latch.await(60, TimeUnit.SECONDS);
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
        }
    }
}
