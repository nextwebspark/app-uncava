package app.lightmove.api.migration.service;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.IntegrationTest;
import app.lightmove.api.core.config.LightMoveProperties;
import app.lightmove.api.core.storage.service.DocumentStore;
import app.lightmove.api.migration.repository.MigrationPartRepository;
import app.lightmove.api.migration.repository.MigrationRepository;
import app.lightmove.api.migration.repository.StagedRecordRepository;
import app.lightmove.api.workspace.service.SandboxWorkspaces;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.time.Clock;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

/** What a check does when it cannot finish (docs/migration-console.md): taken again, never thrown away on one error. */
@IntegrationTest
class MigrationCheckWorkerIntegrationTest extends MigrationUploadSupport {

    @Autowired MigrationRepository migrations;
    @Autowired MigrationPartRepository parts;
    @Autowired StagedRecordRepository staged;
    @Autowired BundleValidator validator;
    @Autowired SandboxWorkspaces firms;
    @Autowired TransactionTemplate transactions;
    @Autowired LightMoveProperties properties;
    @Autowired Clock clock;

    @Test
    @DisplayName("a check the bucket failed is due again a minute later, then passes and stages its records once")
    void aStorageErrorIsTriedAgain() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "blip");
        stateAfterUpload(platform, id, GOOD);
        MigrationCheckWorker flaky = workerOver(failingFirst(1));
        queue(id);

        runUntilIdle(flaky);

        assertThat(state(id)).isEqualTo("CHECKING");
        assertThat(attempts(id)).isEqualTo(1);
        assertThat(db.queryForObject("SELECT check_claimed_at BETWEEN now() - interval '14 minutes 30 seconds' "
                + "AND now() - interval '13 minutes' FROM app_lm_migration WHERE id = ?::uuid", Boolean.class, id))
                .as("stale after 15 minutes, so due in one").isTrue();
        letTheClaimLapse(id);
        runUntilIdle(flaky);
        assertThat(state(id)).isEqualTo("PASSED");
        assertThat(attempts(id)).isEqualTo(2);
        assertThat(stagedCount(id)).isEqualTo(1);
    }

    @Test
    @DisplayName("a check that fails a third time is given up as failed")
    void aThirdFailureIsTheLast() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "outage");
        stateAfterUpload(platform, id, GOOD);
        MigrationCheckWorker failing = workerOver(failingFirst(Integer.MAX_VALUE));
        queue(id);

        for (int attempt = 1; attempt < MigrationCheckWorker.MAX_ATTEMPTS; attempt++) {
            runUntilIdle(failing);
            assertThat(state(id)).isEqualTo("CHECKING");
            letTheClaimLapse(id);
        }
        runUntilIdle(failing);

        assertThat(state(id)).isEqualTo("FAILED");
        assertThat(attempts(id)).isEqualTo(MigrationCheckWorker.MAX_ATTEMPTS);
    }

    @Test
    @DisplayName("a check an instance leaves as it shuts down is taken at once by another")
    void aDeployMidCheckIsTakenByAnother() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "deploy");
        stateAfterUpload(platform, id, GOOD);
        CountDownLatch reading = new CountDownLatch(1);
        MigrationCheckWorker leaving = workerOver(new Delegating(store) {
            @Override
            public InputStream open(String key) throws IOException {
                reading.countDown();
                try {
                    Thread.sleep(20_000);
                } catch (InterruptedException stopped) {
                    throw new InterruptedIOException();
                }
                return super.open(key);
            }
        });
        queue(id);
        leaving.wake();
        assertThat(reading.await(10, TimeUnit.SECONDS)).isTrue();

        leaving.stop();
        waitUntilIdle(leaving);

        assertThat(state(id)).isEqualTo("CHECKING");
        assertThat(attempts(id)).as("not taken again by the instance that is stopping").isEqualTo(1);
        runUntilIdle(workerOver(store));
        assertThat(state(id)).isEqualTo("PASSED");
        assertThat(stagedCount(id)).isEqualTo(1);
    }

    @Test
    @DisplayName("large records are staged a few at a time, never five hundred held at once")
    void largeRecordsAreStagedInSmallBatches() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "large");
        String summary = "x".repeat(3 * 1024 * 1024);
        StringBuilder people = new StringBuilder();
        for (int i = 0; i < 7; i++) {
            people.append("{\"id\":\"p").append(i).append("\",\"full_name\":\"Large\",\"summary\":\"")
                    .append(summary).append("\"}\n");
        }

        assertThat(stateAfterUpload(platform, id, people.toString())).isEqualTo("PASSED");

        assertThat(stagedCount(id)).isEqualTo(7);
        assertThat(db.queryForObject("SELECT count(DISTINCT staged_at) FROM app_lm_migration_staged_record "
                + "WHERE migration_id = ?::uuid", Long.class, id)).as("one transaction for each 8 MB").isEqualTo(3);
    }

    @Test
    @DisplayName("a NUL character in an id or a field's name is dropped, and the record is staged without it")
    void aNulInANameOrAnIdIsStaged() throws Exception {
        String platform = superAdmin();
        String id = migration(platform, "nulname");

        assertThat(stateAfterUpload(platform, id,
                "{\"id\":\"p\\u00001\",\"full_name\":\"A\",\"extra\":{\"cus\\u0000tom\":\"kept\"}}\n"))
                .isEqualTo("PASSED");

        assertThat(db.queryForObject("SELECT payload #>> '{extra,custom}' FROM app_lm_migration_staged_record "
                + "WHERE migration_id = ?::uuid AND source_id = 'p1'", String.class, id)).isEqualTo("kept");
    }

    private MigrationCheckWorker workerOver(DocumentStore documents) {
        return new MigrationCheckWorker(migrations, checkWith(documents), properties, clock);
    }

    private DocumentStore failingFirst(int times) {
        AtomicInteger reads = new AtomicInteger();
        return new Delegating(store) {
            @Override
            public InputStream open(String key) throws IOException {
                if (reads.getAndIncrement() < times) {
                    throw new IOException("the bucket did not answer");
                }
                return super.open(key);
            }
        };
    }

    private MigrationBundleCheck checkWith(DocumentStore documents) {
        return new MigrationBundleCheck(migrations, parts, staged, validator, firms, documents, transactions);
    }

    private int attempts(String id) {
        return db.queryForObject("SELECT check_attempts FROM app_lm_migration WHERE id = ?::uuid", Integer.class, id);
    }

    /** As if the time until the check is due again had passed. */
    private void letTheClaimLapse(String id) {
        db.update("UPDATE app_lm_migration SET check_claimed_at = now() - interval '1 day' WHERE id = ?::uuid", id);
    }
}
