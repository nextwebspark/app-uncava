package app.lightmove.api.migration.service;

import app.lightmove.api.migration.constant.MappingKind;
import app.lightmove.api.migration.dto.MappingAnswerResponse;
import app.lightmove.api.migration.dto.MappingMemberOption;
import app.lightmove.api.migration.dto.MappingReasonOption;
import app.lightmove.api.migration.dto.MappingRowResponse;
import app.lightmove.api.migration.dto.MappingStageOption;
import app.lightmove.api.migration.dto.MappingStatusOption;
import app.lightmove.api.migration.dto.MigrationMappingResponse;
import app.lightmove.api.migration.model.FirmCatalogue;
import app.lightmove.api.migration.model.FirmStatus;
import app.lightmove.api.migration.model.HeldMappings;
import app.lightmove.api.migration.model.MigrationMapping;
import app.lightmove.api.migration.model.StagedSource;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/** The Map step as the console draws it: each source value beside its answer, and the choices the firm offers. */
final class MappingResponseAssembler {

    private MappingResponseAssembler() {
    }

    static MigrationMappingResponse responseOf(StagedSource source, FirmCatalogue firm, HeldMappings held) {
        List<MappingRowResponse> fields = source.fields().stream()
                .map(field -> MappingRowResponse.ofField(field.value(), field.count(),
                        source.fieldSamples().getOrDefault(field.value(), List.of()),
                        answerOf(held.of(MappingKind.FIELD, field.value()), null, firm)))
                .toList();
        List<MappingRowResponse> stages = source.statuses().stream()
                .map(status -> MappingRowResponse.ofStatus(status.value(), status.count(),
                        answerOf(held.of(MappingKind.STATUS, status.value()), null, firm)))
                .toList();
        List<MappingRowResponse> people = source.users().stream()
                .map(user -> MappingRowResponse.ofUser(user.sourceId(), user.name(), user.email(),
                        source.notesByAuthor().getOrDefault(user.sourceId(), 0L),
                        source.tasksByAssignee().getOrDefault(user.sourceId(), 0L),
                        answerOf(held.of(MappingKind.USER, user.sourceId()), user.email(), firm)))
                .toList();
        List<MappingRowResponse> tags = source.tags().stream()
                .map(tag -> MappingRowResponse.ofTag(tag.sourceId(), tag.name(),
                        source.peopleByTag().getOrDefault(tag.sourceId(), 0L),
                        answerOf(held.of(MappingKind.TAG, tag.sourceId()), null, firm)))
                .toList();
        List<MappingMemberOption> members = firm.members().stream()
                .map(member -> new MappingMemberOption(member.userId(), member.name()))
                .toList();
        return new MigrationMappingResponse(fields, stages, people, tags, stageOptionsOf(firm), members, firm.tags(),
                source.fieldsNotShown());
    }

    static MappingAnswerResponse answerOf(MigrationMapping answer, @Nullable String sourceEmail, FirmCatalogue firm) {
        return new MappingAnswerResponse(answer.target(), answer.targetDetail(),
                MappingRules.isMatchedByEmail(answer, sourceEmail, firm), MappingRules.isLeft(answer, firm),
                answer.decidedByName(), answer.decidedAt());
    }

    private static List<MappingStageOption> stageOptionsOf(FirmCatalogue firm) {
        Map<String, List<FirmStatus>> byStage = firm.statuses().stream()
                .collect(Collectors.groupingBy(FirmStatus::stageKey, LinkedHashMap::new, Collectors.toList()));
        return byStage.values().stream()
                .map(statuses -> new MappingStageOption(statuses.getFirst().stageKey(),
                        statuses.getFirst().stageLabel(),
                        statuses.stream().map(MappingResponseAssembler::statusOptionOf).toList()))
                .toList();
    }

    private static MappingStatusOption statusOptionOf(FirmStatus status) {
        return new MappingStatusOption(status.key(), status.label(), status.outOfProcess(), status.reasons().stream()
                .map(reason -> new MappingReasonOption(reason.key(), reason.label()))
                .toList());
    }
}
