package app.lightmove.api.migration.dto;

import java.util.List;

/**
 * The Map step: each tab's rows and what the firm offers them. {@code fieldsNotShown} counts the fields past the first
 * 200, kept in their records.
 */
public record MigrationMappingResponse(
        List<MappingRowResponse> fields,
        List<MappingRowResponse> stages,
        List<MappingRowResponse> people,
        List<MappingRowResponse> tags,
        List<MappingStageOption> stageOptions,
        List<MappingMemberOption> memberOptions,
        List<String> tagOptions,
        int fieldsNotShown
) {
}
