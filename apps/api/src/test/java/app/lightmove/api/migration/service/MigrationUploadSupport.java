package app.lightmove.api.migration.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import app.lightmove.api.core.storage.service.DocumentStore;
import app.lightmove.api.positiontemplate.PositionTemplateFlowSupport;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import tools.jackson.databind.JsonNode;

/** A migration taken from its creation to a checked export, for the tests of what happens to it after. */
abstract class MigrationUploadSupport extends PositionTemplateFlowSupport {

    static final String MIGRATIONS = "/api/v1/platform/migrations";
    static final String GOOD = "{\"id\":\"p1\",\"full_name\":\"Layla Haddad\"}\n";

    @Autowired MigrationCheckWorker worker;
    @Autowired DocumentStore store;

    String migration(String platform, String name) throws Exception {
        Firm firm = firm("Check " + name, name);
        String firmId = db.queryForObject("""
                SELECT m.workspace_id::text FROM app_lm_workspace_member m JOIN app_lm_user u ON u.id = m.user_id
                 WHERE u.email = ?""", String.class, firm.email());
        return expect(201, postJson(platform, MIGRATIONS, """
                {"firmWorkspaceId":"%s","source":"BULLHORN","label":"Backup"}""".formatted(firmId)))
                .get("id").asString();
    }

    String stateAfterUpload(String platform, String id, String people) throws Exception {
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

    String state(String id) {
        return db.queryForObject("SELECT bundle_state FROM app_lm_migration WHERE id = ?::uuid", String.class, id);
    }

    long stagedCount(String id) {
        return db.queryForObject("SELECT count(*) FROM app_lm_migration_staged_record WHERE migration_id = ?::uuid",
                Long.class, id);
    }

    /** Waiting for a check as a finished upload is, but with no wake, so the worker under test takes it. */
    void queue(String id) {
        db.update("UPDATE app_lm_migration SET bundle_state = 'QUEUED', check_attempts = 0 WHERE id = ?::uuid", id);
    }

    void runUntilIdle(MigrationCheckWorker one) throws InterruptedException {
        one.wake();
        waitUntilIdle(one);
    }

    static void waitUntilIdle(MigrationCheckWorker one) throws InterruptedException {
        for (int i = 0; i < 300 && !one.isIdle(); i++) {
            Thread.sleep(50);
        }
        assertThat(one.isIdle()).isTrue();
    }

    static byte[] zip(String people) throws IOException {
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

    static class Delegating implements DocumentStore {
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
