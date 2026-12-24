package app.lightmove.api.platformwording.service;

import app.lightmove.api.core.audit.constant.PlatformEventType;
import app.lightmove.api.core.audit.service.AuditService;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.core.reload.PlatformConfigReload;
import app.lightmove.api.core.wording.model.WordingEntry;
import app.lightmove.api.core.wording.model.WordingOverride;
import app.lightmove.api.core.wording.service.Wording;
import app.lightmove.api.core.wording.service.WordingCatalogue;
import app.lightmove.api.core.wording.service.WordingPlaceholders;
import app.lightmove.api.platformwording.dto.ApprovedWordingDraft;
import app.lightmove.api.platformwording.dto.PublishWordingRequest;
import app.lightmove.api.platformwording.dto.PutWordingLiveRequest;
import app.lightmove.api.platformwording.dto.WordingReleaseResponse;
import app.lightmove.api.platformwording.model.WordingChange;
import app.lightmove.api.platformwording.model.WordingDraft;
import app.lightmove.api.platformwording.model.WordingRelease;
import app.lightmove.api.platformwording.repository.PlatformWordingRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Publishing the approved drafts as the next release, and moving the live label: each with its record and the reload in
 * one transaction, so no instance reloads before it commits.
 */
@Service
@RequiredArgsConstructor
public class WordingPublicationService {

    private static final int AUDITED_KEYS = 100;

    private final WordingCatalogue catalogue;
    private final PlatformWordingRepository repository;
    private final WordingTextRules rules;
    private final PlatformConfigReload reload;
    private final TransactionTemplate transactions;
    private final AuditService audit;

    /**
     * Publishing is the approval, so nobody publishes a draft they wrote, and only the drafts named are published, each
     * as its approver read it.
     */
    public WordingReleaseResponse publish(UUID userId, PublishWordingRequest request, HttpServletRequest httpRequest) {
        String note = request.note().strip();
        discardDraftsOfDroppedTexts(userId, httpRequest);
        Published published = transactions.execute(status -> {
            repository.lock();
            List<WordingDraft> drafts = approvedDrafts(userId, request.drafts());
            int live = repository.liveVersion();
            Map<String, WordingOverride> overrides = new TreeMap<>(repository.release(live)
                    .map(WordingRelease::overrides)
                    .orElse(Map.of()));
            List<WordingChange> changes = new ArrayList<>();
            Map<String, UUID> writers = new HashMap<>();
            List<String> outdated = new ArrayList<>();
            for (WordingDraft draft : drafts) {
                // A text dropped by a release deployed since the discard above: it goes with the others.
                Optional<WordingEntry> catalogued = catalogue.entry(draft.key());
                if (catalogued.isEmpty()) {
                    continue;
                }
                WordingEntry entry = catalogued.get();
                String to = draft.text() == null ? entry.shippedText() : publishable(entry, draft);
                if (to == null) {
                    outdated.add(entry.key());
                    continue;
                }
                WordingOverride before = overrides.get(entry.key());
                String from = WordingPlaceholders.servingEdit(entry, before).orElse(entry.shippedText());
                WordingOverride after = draft.text() == null ? null : new WordingOverride(to, entry.shippedSha256());
                if (after == null) {
                    overrides.remove(entry.key());
                } else {
                    overrides.put(entry.key(), after);
                }
                if (!Objects.equals(before, after)) {
                    changes.add(new WordingChange(entry.key(), from, to));
                    writers.put(entry.key(), draft.writerId());
                }
            }
            if (!outdated.isEmpty()) {
                throw ApiException.withProperty(ErrorCode.WORDING_DRAFT_OUTDATED, "keys", outdated);
            }
            if (changes.isEmpty()) {
                List<String> unchanged = drafts.stream().map(WordingDraft::key)
                        .filter(key -> catalogue.entry(key).isPresent())
                        .toList();
                throw unchanged.isEmpty() ? ApiException.of(ErrorCode.WORDING_NOTHING_TO_PUBLISH)
                        : ApiException.withProperty(ErrorCode.WORDING_DRAFTS_CHANGE_NOTHING, "keys", unchanged);
            }
            int version = repository.nextVersion();
            repository.insertRelease(version, overrides, changes, note, userId);
            repository.insertWriters(version, writers);
            repository.moveLive(live, version, userId, null);
            repository.removeDrafts(drafts.stream().map(WordingDraft::key).toList());
            reload.bump(Wording.SCOPE);
            return new Published(live, version, changes.stream().map(WordingChange::key).toList(),
                    writers.values().stream().filter(Objects::nonNull).distinct().map(UUID::toString).sorted()
                            .toList());
        });
        audit.event(PlatformEventType.WORDING_PUBLISHED)
                .actor(userId)
                .target("wordingRelease", Integer.toString(published.version()))
                .detail("fromVersion", published.from())
                .detail("changeCount", published.keys().size())
                .detail("keys", String.join(",", published.keys().stream().limit(AUDITED_KEYS).toList()))
                .detail("writtenBy", String.join(",", published.writers()))
                .detail("note", note)
                .from(httpRequest)
                .record();
        return releaseResponse(published.version());
    }

    public WordingReleaseResponse putLive(UUID userId, PutWordingLiveRequest request,
                                          HttpServletRequest httpRequest) {
        int version = request.version();
        String reason = request.reason().strip();
        int from = transactions.execute(status -> {
            repository.lock();
            int live = repository.liveVersion();
            if (live == version) {
                throw ApiException.of(ErrorCode.WORDING_ALREADY_LIVE);
            }
            WordingRelease target = repository.release(version)
                    .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "No wording release " + version));
            List<String> broken = editsTheRulesRefuse(target, repository.release(live)
                    .map(WordingRelease::overrides)
                    .orElse(Map.of()));
            if (!broken.isEmpty()) {
                throw ApiException.withProperty(ErrorCode.WORDING_RELEASE_BREAKS_RULES, "keys", broken);
            }
            repository.moveLive(live, version, userId, reason);
            reload.bump(Wording.SCOPE);
            return live;
        });
        audit.event(version < from ? PlatformEventType.WORDING_ROLLED_BACK : PlatformEventType.WORDING_PUT_LIVE)
                .actor(userId)
                .target("wordingRelease", Integer.toString(version))
                .detail("fromVersion", from)
                .detail("reason", reason)
                .from(httpRequest)
                .record();
        return releaseResponse(version);
    }

    /**
     * The edits a move would bring in that today's rules refuse, as a word or address banned since. One already serving
     * is left out: it is no worse after the move, and must not hold up a roll back.
     */
    private List<String> editsTheRulesRefuse(WordingRelease release, Map<String, WordingOverride> serving) {
        List<String> broken = new ArrayList<>();
        release.overrides().forEach((key, override) -> catalogue.entry(key)
                .filter(entry -> WordingPlaceholders.servingEdit(entry, override).isPresent())
                .filter(entry -> !override.text().equals(
                        serving.containsKey(key) ? serving.get(key).text() : null))
                .ifPresent(entry -> {
                    try {
                        rules.require(entry, override.text());
                    } catch (ApiException refused) {
                        broken.add(key);
                    }
                }));
        return broken;
    }

    /**
     * A draft is published only against the shipped text it was written for, and only while it still keeps the rules:
     * a release since may have changed what it should say, or what an edit may say. Null when it must be saved again.
     */
    private String publishable(WordingEntry entry, WordingDraft draft) {
        if (!entry.shippedSha256().equals(draft.shippedSha256())) {
            return null;
        }
        try {
            return rules.require(entry, draft.text());
        } catch (ApiException noLongerAllowed) {
            return null;
        }
    }

    /**
     * A draft of a text the release no longer has can be published by nobody: it goes, in its own transaction, so a
     * publish refused after it does not bring it back.
     */
    private void discardDraftsOfDroppedTexts(UUID userId, HttpServletRequest httpRequest) {
        List<String> dropped = transactions.execute(status -> {
            repository.lock();
            List<String> keys = repository.drafts().stream()
                    .map(WordingDraft::key)
                    .filter(key -> catalogue.entry(key).isEmpty())
                    .toList();
            if (!keys.isEmpty()) {
                repository.removeDrafts(keys);
            }
            return keys;
        });
        dropped.forEach(key -> audit.event(PlatformEventType.WORDING_DRAFT_DISCARDED)
                .actor(userId)
                .target("wording", key)
                .detail("reason", "textNoLongerShipped")
                .from(httpRequest)
                .record());
    }

    private List<WordingDraft> approvedDrafts(UUID approverId, List<ApprovedWordingDraft> approved) {
        Map<String, Instant> asRead = new HashMap<>();
        approved.forEach(draft -> asRead.put(draft.key(), draft.updatedAt()));
        List<WordingDraft> drafts = repository.draftsLockedForPublish(asRead.keySet());
        // A draft of a text the release no longer ships is discarded rather than published, so it is not unread.
        Set<String> unread = asRead.keySet().stream().filter(key -> catalogue.entry(key).isPresent())
                .collect(Collectors.toCollection(TreeSet::new));
        drafts.stream().filter(draft -> draft.updatedAt().equals(asRead.get(draft.key()))).map(WordingDraft::key)
                .forEach(unread::remove);
        if (!unread.isEmpty()) {
            throw ApiException.withProperty(ErrorCode.WORDING_DRAFTS_MOVED_ON, "keys", List.copyOf(unread));
        }
        List<String> own = drafts.stream().filter(draft -> approverId.equals(draft.writerId())).map(WordingDraft::key)
                .toList();
        if (!own.isEmpty()) {
            throw ApiException.withProperty(ErrorCode.WORDING_NEEDS_ANOTHER_APPROVER, "keys", own);
        }
        return drafts;
    }

    private WordingReleaseResponse releaseResponse(int version) {
        int live = repository.liveVersion();
        return repository.release(version)
                .map(release -> WordingReleaseResponse.of(release, live, repository.writersOf(version)))
                .orElseThrow();
    }

    private record Published(int from, int version, List<String> keys, List<String> writers) {
    }
}
