package app.lightmove.api.universe.model;

import app.lightmove.api.common.constant.CompetencyPanel;
import app.lightmove.api.common.constant.EmploymentType;
import app.lightmove.api.common.constant.Seniority;
import app.lightmove.api.position.constant.MandateReason;
import app.lightmove.api.position.dto.CompetencyDto;
import app.lightmove.api.position.dto.MandateContextDto;
import app.lightmove.api.position.dto.OrgNodeDto;
import app.lightmove.api.position.dto.PositionDetailsDto;
import app.lightmove.api.position.dto.PositionResponse;
import app.lightmove.api.position.dto.ResponsibilityDto;
import app.lightmove.api.position.dto.StrategicPriorityDto;
import app.lightmove.api.position.model.BriefCompetency;
import app.lightmove.api.position.model.BriefCriterion;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.modulith.NamedInterface;

/**
 * What a position is for, as much of its brief as a model may read: an allowlist, so a field added to the brief
 * reaches no model until it is named here. The internal notes and the pay are left out, and the org chart gives
 * titles alone, never the names of the people in its seats.
 */
@NamedInterface(name = "api", propagate = false)
public record ReadableMandateBrief(
        String roleTitle,
        @Nullable Seniority seniority,
        @Nullable String department,
        @Nullable String locationCity,
        @Nullable String locationCountry,
        @Nullable EmploymentType employmentType,
        List<String> responsibilities,
        @Nullable String narrative,
        @Nullable MandateReason mandateReason,
        @Nullable String businessDriver,
        List<String> strategicPriorities,
        boolean confidential,
        @Nullable String reportsTo,
        List<String> directReports,
        @Nullable String teamSize,
        List<BriefCriterion> criteria,
        List<BriefCompetency> competencies,
        int technicalShare
) {

    public static ReadableMandateBrief of(PositionResponse brief) {
        PositionDetailsDto details = brief.details();
        MandateContextDto context = brief.context();
        List<OrgNodeDto> chart = brief.reporting().orgChart();
        OrgNodeDto seat = chart.stream().filter(OrgNodeDto::mandateSeat).findFirst().orElse(null);
        return new ReadableMandateBrief(
                details.roleTitle(),
                details.seniority(),
                details.department(),
                details.locationCity(),
                details.locationCountry(),
                details.employmentType(),
                details.responsibilities().stream().map(ResponsibilityDto::text).toList(),
                details.narrative(),
                context.mandateReason(),
                context.businessDriver(),
                context.strategicPriorities().stream()
                        .filter(StrategicPriorityDto::selected)
                        .map(StrategicPriorityDto::name)
                        .toList(),
                context.confidential(),
                seat == null || seat.parentNodeId() == null ? null
                        : titlesOf(chart.stream().filter(node -> seat.parentNodeId().equals(node.nodeId())))
                                .stream().findFirst().orElse(null),
                seat == null ? List.of()
                        : titlesOf(chart.stream().filter(node -> seat.nodeId().equals(node.parentNodeId()))),
                brief.reporting().teamSize(),
                brief.assessment().criteria().stream()
                        .map(criterion -> new BriefCriterion(criterion.text(), criterion.mode()))
                        .toList(),
                Stream.concat(panel(CompetencyPanel.TECHNICAL, brief.assessment().technical()),
                        panel(CompetencyPanel.BEHAVIOURAL, brief.assessment().behavioural())).toList(),
                brief.assessment().technicalShare());
    }

    private static List<String> titlesOf(Stream<OrgNodeDto> seats) {
        return seats.map(OrgNodeDto::title)
                .filter(Objects::nonNull)
                .filter(title -> !title.isBlank())
                .toList();
    }

    private static Stream<BriefCompetency> panel(CompetencyPanel panel, List<CompetencyDto> competencies) {
        return competencies.stream().map(competency -> new BriefCompetency(panel, competency.name(),
                competency.description(), competency.weight()));
    }
}
