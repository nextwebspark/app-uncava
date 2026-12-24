package app.lightmove.api.universe.service;

import app.lightmove.api.position.dto.CompensationDto;
import app.lightmove.api.position.service.PositionService;
import app.lightmove.api.strategy.dto.CompanyRefDto;
import app.lightmove.api.strategy.service.StrategyService;
import app.lightmove.api.triagecompany.constant.TriageCompanyStatus;
import app.lightmove.api.triagecompany.model.TriageCompanyMatches;
import app.lightmove.api.triagecompany.service.TriageCompanyReadService;
import app.lightmove.api.universe.model.HiringSide;
import app.lightmove.api.universe.model.MandateExclusions;
import app.lightmove.api.universe.model.ReadableMandateBrief;
import app.lightmove.api.universe.model.UniverseToolContext;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.NamedInterface;
import org.springframework.stereotype.Service;

/** What a search starts from: the role, who is hiring for it, and the companies to leave out. */
@Service
@RequiredArgsConstructor
@NamedInterface(name = "api", propagate = false)
public class MandateContextToolkit {

    static final int MAX_DECLINED = 500;

    private final PositionService positions;
    private final HiringSideResolver hiringSides;
    private final StrategyService strategies;
    private final TriageCompanyReadService triaged;

    public ReadableMandateBrief readBrief(UniverseToolContext context, UniverseToolListener listener) {
        int step = listener.startStep("Reading the position brief");
        ReadableMandateBrief brief = ReadableMandateBrief.of(
                positions.briefOf(context.workspaceId(), context.projectId()));
        listener.finishStep(step, describe(brief));
        return brief;
    }

    /** The pay the brief offers, apart from {@link #readBrief} so a door reads it only for a caller allowed it. */
    public CompensationDto readPay(UniverseToolContext context, UniverseToolListener listener) {
        int step = listener.startStep("Reading the position's pay");
        CompensationDto pay = positions.compensationOf(context.workspaceId(), context.projectId());
        listener.finishStep(step, null);
        return pay;
    }

    public HiringSide readHiringSide(UniverseToolContext context, UniverseToolListener listener) {
        int step = listener.startStep("Reading who is hiring");
        HiringSide side = hiringSides.resolve(context.workspaceId(), context.projectId());
        listener.finishStep(step, side.hiringCompany().name());
        return side;
    }

    /**
     * Declined by the company's own stage: the Declined list on screen also draws a company of another stage for an
     * executive declined there, and that company is not ruled out.
     */
    public MandateExclusions readExclusions(UniverseToolContext context, UniverseToolListener listener) {
        int step = listener.startStep("Reading the companies to leave out");
        List<CompanyRefDto> offLimits = strategies.offLimitsOf(context.workspaceId(), context.projectId());
        TriageCompanyMatches declined = triaged.ofStageExcluding(context.workspaceId(), context.projectId(),
                TriageCompanyStatus.DECLINED, Set.of(), MAX_DECLINED);
        listener.finishStep(step, offLimits.size() + " off limits, " + declined.totalCount() + " declined");
        return new MandateExclusions(offLimits, declined.companies(), declined.totalCount());
    }

    /** "Chief Financial Officer · Group Finance · Dubai, United Arab Emirates". */
    private static String describe(ReadableMandateBrief brief) {
        String location = joined(", ", brief.locationCity(), brief.locationCountry());
        String described = joined(" · ", brief.roleTitle(), brief.department(), location);
        boolean drafted = !brief.responsibilities().isEmpty() || hasText(brief.narrative())
                || hasText(brief.businessDriver());
        return drafted ? described : joined(" · ", described, "no brief written yet");
    }

    private static String joined(String separator, String... parts) {
        return Stream.of(parts).filter(MandateContextToolkit::hasText).collect(Collectors.joining(separator));
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
