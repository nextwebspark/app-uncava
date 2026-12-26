package app.lightmove.api.migration.model;

import app.lightmove.api.migration.constant.MappingKind;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** A migration's answers, found by the source value they are for. */
public final class HeldMappings {

    private final Map<SourceValue, MigrationMapping> answers;

    public HeldMappings(List<MigrationMapping> answers) {
        this.answers = answers.stream().collect(Collectors.toMap(
                answer -> new SourceValue(answer.kind(), answer.sourceKey()), Function.identity()));
    }

    /** The answer held, or an empty one. */
    public MigrationMapping of(MappingKind kind, String sourceKey) {
        MigrationMapping held = answers.get(new SourceValue(kind, sourceKey));
        return held != null ? held : MigrationMapping.proposed(kind, sourceKey, null, null);
    }

    /** Whether a proposal says something new: nothing is held yet, or only an older proposal that differs. */
    public boolean isChangedBy(MigrationMapping proposal) {
        MigrationMapping held = answers.get(new SourceValue(proposal.kind(), proposal.sourceKey()));
        return held == null || (held.decidedAt() == null && !held.hasSameAnswerAs(proposal));
    }

    private record SourceValue(MappingKind kind, String sourceKey) {
    }
}
