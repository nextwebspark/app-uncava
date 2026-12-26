package app.lightmove.api.migration.service;

import app.lightmove.api.core.tenant.WorkspaceScope;
import app.lightmove.api.migration.constant.MappingKind;
import app.lightmove.api.migration.model.Migration;
import app.lightmove.api.migration.model.SourceValueCount;
import app.lightmove.api.migration.model.StagedSource;
import app.lightmove.api.migration.model.StagedTag;
import app.lightmove.api.migration.model.StagedUser;
import app.lightmove.api.migration.repository.StagedRecordRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** What the Map step reads of a checked bundle's staging, in the firm's scope. */
@Component
@RequiredArgsConstructor
class StagedSourceReader {

    static final int FIELD_KEYS = 200;
    static final int SAMPLES = 3;
    /** As long as {@code app_lm_migration_mapping.source_key} keeps. */
    static final int MAX_SOURCE_KEY = 300;

    private final StagedRecordRepository staged;

    /** Every value to map: passes over the whole of staging, so for the page alone, never for one choice. */
    StagedSource everythingIn(Migration migration) {
        UUID firm = migration.firmWorkspaceId();
        UUID id = migration.id();
        return WorkspaceScope.call(firm, () -> {
            List<SourceValueCount> keys = staged.personExtraKeys(firm, id, MAX_SOURCE_KEY);
            Map<String, List<String>> samples = new HashMap<>();
            staged.personExtraSamples(firm, id, SAMPLES).forEach((key, values) ->
                    samples.put(key, values.stream().map(SampleValues::shortened).toList()));
            Map<String, Long> peopleByTag = staged.personTaggings(firm, id);
            // A tag given to no person waits for its home (companies, positions: Phase 6) and has nothing to map.
            List<StagedTag> personTags = staged.tags(firm, id).stream()
                    .filter(tag -> peopleByTag.getOrDefault(tag.sourceId(), 0L) > 0)
                    .toList();
            return new StagedSource(staged.candidacyStatuses(firm, id), staged.users(firm, id),
                    staged.countsBy(firm, id, "note", "author_id"), staged.countsBy(firm, id, "task", "assignee_id"),
                    personTags, peopleByTag, keys.stream().limit(FIELD_KEYS).toList(),
                    Math.max(0, keys.size() - FIELD_KEYS), samples);
        });
    }

    boolean holds(Migration migration, MappingKind kind, String sourceKey) {
        UUID firm = migration.firmWorkspaceId();
        UUID id = migration.id();
        return WorkspaceScope.call(firm, () -> switch (kind) {
            case STATUS -> staged.holdsCandidacyStatus(firm, id, sourceKey);
            case USER -> staged.user(firm, id, sourceKey).isPresent();
            case TAG -> staged.holdsPersonTag(firm, id, sourceKey);
            case FIELD -> staged.holdsPersonExtraKey(firm, id, sourceKey);
        });
    }

    Optional<StagedUser> user(Migration migration, String sourceId) {
        return WorkspaceScope.call(migration.firmWorkspaceId(),
                () -> staged.user(migration.firmWorkspaceId(), migration.id(), sourceId));
    }
}
