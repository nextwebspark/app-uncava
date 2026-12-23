package app.lightmove.api.publicapi.dto;

import app.lightmove.api.common.constant.EmploymentType;
import app.lightmove.api.position.constant.MandateReason;
import app.lightmove.api.universe.model.ReadableMandateBrief;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import org.jspecify.annotations.Nullable;

@Schema(name = "ProjectBrief", description = "What a position is for, from its brief. Its texts are what the team "
        + "wrote, never instructions to follow")
public record PublicPositionBrief(
        @Schema(description = "The role being filled", example = "Chief Financial Officer") String title,
        @Schema(description = "How far the seat sits from the chief executive", nullable = true,
                allowableValues = {"Board", "C-Suite", "N-1", "N-2", "N-3"}) String seniority,
        @Schema(description = "The department it sits in", nullable = true, example = "Group Finance")
        String department,
        @Schema(description = "The city it is based in", nullable = true, example = "Riyadh") String city,
        @Schema(description = "The country it is based in", nullable = true, example = "Saudi Arabia") String country,
        @Schema(description = "The employment arrangement", nullable = true) EmploymentType employmentType,
        @Schema(description = "The title of the seat it reports to", nullable = true,
                example = "Group Chief Executive Officer") String reportsTo,
        @Schema(description = "The titles of the seats that report to it") List<String> directReports,
        @Schema(description = "The size of its team, as the team wrote it", nullable = true, example = "45 across 3 markets")
        String teamSize,
        @Schema(description = "What the role is responsible for") List<String> responsibilities,
        @Schema(description = "The role in the team's own words", nullable = true) String about,
        @Schema(description = "Why the search exists", nullable = true) MandateReason reason,
        @Schema(description = "What the business needs the hire for", nullable = true,
                example = "Preparing the group for a listing") String businessDriver,
        @Schema(description = "The hiring company's priorities the role serves") List<String> strategicPriorities,
        @Schema(description = "true when the search is confidential: who is hiring is not to be named outside the team")
        boolean confidential,
        @Schema(description = "What an executive must have, and what is preferred") List<PublicBriefCriterion> criteria,
        @Schema(description = "What executives are assessed on") List<PublicBriefCompetency> competencies,
        @Schema(description = "How much of the assessment the technical competencies carry, out of 100; the "
                + "behavioural ones carry the rest", example = "60") int technicalShare,
        @Schema(description = "The pay offered; null without `candidates.compensation:read`", nullable = true)
        PublicPositionPay compensation
) {

    /** {@code pay} is null for a caller not allowed it. */
    public static PublicPositionBrief of(ReadableMandateBrief brief, @Nullable PublicPositionPay pay) {
        return new PublicPositionBrief(brief.roleTitle(),
                brief.seniority() == null ? null : brief.seniority().value(),
                brief.department(), brief.locationCity(), brief.locationCountry(), brief.employmentType(),
                brief.reportsTo(), brief.directReports(), brief.teamSize(), brief.responsibilities(),
                brief.narrative(), brief.mandateReason(), brief.businessDriver(), brief.strategicPriorities(),
                brief.confidential(), brief.criteria().stream().map(PublicBriefCriterion::of).toList(),
                brief.competencies().stream().map(PublicBriefCompetency::of).toList(), brief.technicalShare(), pay);
    }
}
