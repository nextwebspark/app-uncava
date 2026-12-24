package app.lightmove.api.migration.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import app.lightmove.api.IntegrationTest;
import app.lightmove.api.core.config.LightMoveProperties;
import app.lightmove.api.core.storage.service.DocumentStore;
import app.lightmove.api.migration.repository.MigrationPartRepository;
import app.lightmove.api.migration.repository.MigrationRepository;
import app.lightmove.api.migration.repository.StagedRecordRepository;
import app.lightmove.api.positiontemplate.PositionTemplateFlowSupport;
import app.lightmove.api.workspace.service.SandboxWorkspaces;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;

/** What a check does when it cannot finish (docs/migration-console.md): taken again, never thrown away on one error. */
@IntegrationTest
class MigrationCheckWorkerIntegrationTest extends PositionTemplateFlowSupport {

    private static final String MIGRATIONS = "/api/v1/platform/migrations";
    private static final String GOOD = "{\"id\":\"p1\",\"full_name\":\"Layla Haddad\"}\n";

    @Autowired MigrationCheckWorker worker;
    @Autowired MigrationRepository migrations;
    @Autowired MigrationPartRepository parts;
    @Autowired StagedRecordRepository staged;
    @Autowired BundleValidator validator;
    @Autowired SandboxWorkspaces firms;
    @Autowired DocumentStore store;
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

    private String migration(String platform, String name) throws Exception {
        Firm firm = firm("Check " + name, name);
        String firmId = db.queryForObject("""
                SELECT m.workspace_id::text FROM app_lm_workspace_member m JOIN app_lm_user u ON u.id = m.user_id
                 WHERE u.email = ?""", String.class, firm.email());
        return expect(201, postJson(platform, MIGRATIONS, """
                {"firmWorkspaceId":"%s","source":"BULLHORN","label":"Backup"}""".formatted(firmId)))
                .get("id").asString();
    }

    private String stateAfterUpload(String platform, String id, String people) throws Exception {
        byte[] bundle = zip(people);
        JsonNode started = expect(201, postJson(platform, MIGRATIONS + "/" + id + "/uploads",
                "{\"fileName\":\"export.zip\",\"sizeBytes\":" + bundle.length + "}"));
        String upload = MIGRATIONS + "/" + id + "/uploads/" + started.get("uploadId").asString();
        expect(204, mvc.perform(put(upload + "/parts/0").header("Authorization", bearer(platform))
                .contentType(MediaType.APPLICATION_OCTET_STREAM).content(bundle)).andReturn());
        expect(204, postJson(platform, upload + "/finish", ""));
        for (int i = 0; i < 300 && List.of("QUEUED", "CHECKING").contains(state(id)); i++) {
            worker.wake();
            Thread.sleep(100);
        }
        return state(id);
    }

    private String state(String id) {
        return db.queryForObject("SELECT bundle_state FROM app_lm_migration WHERE id = ?::uuid", String.class, id);
    }

    private long stagedCount(String id) {
        return db.queryForObject("SELECT count(*) FROM app_lm_migration_staged_record WHERE migration_id = ?::uuid",
                Long.class, id);
    }

    /** Waiting for a check as a finished upload is, but with no wake, so the worker under test takes it. */
    private void queue(String id) {
        db.update("UPDATE app_lm_migration SET bundle_state = 'QUEUED', check_attempts = 0 WHERE id = ?::uuid", id);
    }

    private int attempts(String id) {
        return db.queryForObject("SELECT check_attempts FROM app_lm_migration WHERE id = ?::uuid", Integer.class, id);
    }

    /** As if the time until the check is due again had passed. */
    private void letTheClaimLapse(String id) {
        db.update("UPDATE app_lm_migration SET check_claimed_at = now() - interval '1 day' WHERE id = ?::uuid", id);
    }

    private void runUntilIdle(MigrationCheckWorker one) throws InterruptedException {
        one.wake();
        waitUntilIdle(one);
    }

    private static void waitUntilIdle(MigrationCheckWorker one) throws InterruptedException {
        for (int i = 0; i < 300 && !one.isIdle(); i++) {
            Thread.sleep(50);
        }
        assertThat(one.isIdle()).isTrue();
    }

    private static byte[] zip(String people) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
            zip.putNextEntry(new ZipEntry("manifest.json"));
            zip.write("""
                    {"format":"uncava-migration-bundle","version":1,
                     "source":{"system":"BULLHORN","exported_at":"2026-11-01T09:00:00Z"},
                     "files":{"person":{"path":"person.jsonl","count":%d}}}""".formatted(people.lines().count())
                    .getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            zip.putNextEntry(new ZipEntry("person.jsonl"));
            zip.write(people.getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
        }
        return bytes.toByteArray();
    }

    private static class Delegating implements DocumentStore {
        private final DocumentStore real;

        Delegating(DocumentStore real) {
            this.real = real;
        }

        @Override
        public void put(String key, InputStream content, long size, String type) throws IOException {
            real.put(key, content, size, type);
        }

        @Override
        public OutputStream create(String key, String contentType) throws IOException {
            return real.create(key, contentType);
        }

        @Override
        public InputStream open(String key) throws IOException {
            return real.open(key);
        }

        @Override
        public void delete(String key) throws IOException {
            real.delete(key);
        }

        @Override
        public long deletePrefix(String prefix) throws IOException {
            return real.deletePrefix(prefix);
        }
    }
}
