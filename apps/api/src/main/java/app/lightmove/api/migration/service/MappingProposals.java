package app.lightmove.api.migration.service;

import app.lightmove.api.dataimport.constant.ImportTargetField;
import app.lightmove.api.dataimport.model.HeaderMatch;
import app.lightmove.api.dataimport.service.HeuristicColumnMatcher;
import app.lightmove.api.migration.constant.FieldTarget;
import app.lightmove.api.migration.constant.MappingKind;
import app.lightmove.api.migration.constant.TagTarget;
import app.lightmove.api.migration.constant.UserTarget;
import app.lightmove.api.migration.model.FirmCatalogue;
import app.lightmove.api.migration.model.FirmStatus;
import app.lightmove.api.migration.model.MigrationMapping;
import app.lightmove.api.migration.model.SourceValueCount;
import app.lightmove.api.migration.model.StagedSource;
import app.lightmove.api.migration.model.StagedTag;
import app.lightmove.api.migration.model.StagedUser;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** The answer each source value is given before an operator looks, from the firm's own catalogue. */
@Component
@RequiredArgsConstructor
class MappingProposals {

    private static final Map<ImportTargetField, FieldTarget> FIELD_MATCHES = Map.of(
            ImportTargetField.CANDIDATE_TITLE, FieldTarget.TITLE,
            ImportTargetField.COMPANY_NAME, FieldTarget.COMPANY,
            ImportTargetField.CANDIDATE_EMAIL, FieldTarget.EMAIL,
            ImportTargetField.CANDIDATE_PHONE, FieldTarget.PHONE,
            ImportTargetField.CANDIDATE_LINKEDIN, FieldTarget.LINKEDIN,
            ImportTargetField.CANDIDATE_CITY, FieldTarget.LOCATION,
            ImportTargetField.CANDIDATE_COUNTRY, FieldTarget.LOCATION,
            ImportTargetField.CANDIDATE_SUMMARY, FieldTarget.SUMMARY);

    private final HeuristicColumnMatcher matcher;

    List<MigrationMapping> of(StagedSource source, FirmCatalogue firm) {
        return Stream.of(
                        source.statuses().stream().map(status -> ofStatus(status.value(), firm)),
                        source.users().stream().map(user -> ofUser(user, firm)),
                        source.tags().stream().map(tag -> ofTag(tag, firm)),
                        source.fields().stream().map(this::ofField))
                .flatMap(proposals -> proposals)
                .toList();
    }

    private static MigrationMapping ofStatus(String status, FirmCatalogue firm) {
        return MigrationMapping.proposed(MappingKind.STATUS, status,
                firm.statusLabelled(status).map(FirmStatus::key).orElse(null), null);
    }

    private static MigrationMapping ofUser(StagedUser user, FirmCatalogue firm) {
        return Optional.ofNullable(user.email())
                .flatMap(firm::memberWithEmail)
                .map(member -> MigrationMapping.proposed(MappingKind.USER, user.sourceId(), UserTarget.MEMBER.name(),
                        member.userId().toString()))
                .orElseGet(() -> MigrationMapping.proposed(MappingKind.USER, user.sourceId(),
                        UserTarget.FORMER_COLLEAGUE.name(), null));
    }

    private static MigrationMapping ofTag(StagedTag tag, FirmCatalogue firm) {
        return firm.tagLabelled(tag.name())
                .map(label -> MigrationMapping.proposed(MappingKind.TAG, tag.sourceId(), TagTarget.EXISTING.name(),
                        label))
                .orElseGet(() -> MigrationMapping.proposed(MappingKind.TAG, tag.sourceId(), TagTarget.NEW.name(),
                        null));
    }

    private MigrationMapping ofField(SourceValueCount field) {
        FieldTarget target = matcher.match(field.value())
                .filter(HeaderMatch::certain)
                .map(match -> FIELD_MATCHES.get(match.field()))
                .orElse(FieldTarget.KEEP);
        return MigrationMapping.proposed(MappingKind.FIELD, field.value(), target.name(), null);
    }
}
