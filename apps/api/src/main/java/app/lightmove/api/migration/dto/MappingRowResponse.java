package app.lightmove.api.migration.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * One source value of the Map step beside its answer. {@code label} is the status, user or tag name or the field's key;
 * {@code count} the candidacies in a status, the notes a user wrote, or the people with a tag or a field; {@code
 * taskCount} the tasks a user was given; {@code email} a source user's, read from the export to match and never kept;
 * {@code samples} a field's, an address or a phone shortened.
 */
public record MappingRowResponse(
        String sourceKey,
        String label,
        long count,
        long taskCount,
        @Nullable String email,
        List<String> samples,
        @JsonUnwrapped MappingAnswerResponse answer
) {

    public static MappingRowResponse ofStatus(String status, long candidacies, MappingAnswerResponse answer) {
        return new MappingRowResponse(status, status, candidacies, 0, null, List.of(), answer);
    }

    public static MappingRowResponse ofUser(String sourceId, String name, @Nullable String email, long notes,
                                            long tasks, MappingAnswerResponse answer) {
        return new MappingRowResponse(sourceId, name, notes, tasks, email, List.of(), answer);
    }

    public static MappingRowResponse ofTag(String sourceId, String name, long people, MappingAnswerResponse answer) {
        return new MappingRowResponse(sourceId, name, people, 0, null, List.of(), answer);
    }

    public static MappingRowResponse ofField(String key, long people, List<String> samples,
                                             MappingAnswerResponse answer) {
        return new MappingRowResponse(key, key, people, 0, null, samples, answer);
    }
}
