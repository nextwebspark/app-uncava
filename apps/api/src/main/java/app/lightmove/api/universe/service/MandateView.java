package app.lightmove.api.universe.service;

import app.lightmove.api.strategy.service.StrategyService;
import app.lightmove.api.triagecompany.model.MandateStages;
import app.lightmove.api.triagecompany.service.TriageCompanyReadService;
import app.lightmove.api.universe.model.UniverseToolContext;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.function.BiFunction;
import java.util.function.Function;

/** What the context's mandate says about companies an operation found: off limits, or already filed at a stage. */
final class MandateView {

    private MandateView() {
    }

    static Set<String> offLimits(StrategyService strategies, UniverseToolContext context) {
        return Set.copyOf(strategies.scopeOf(context.workspaceId(), context.projectId()).offLimitsAccountIds());
    }

    static <T> MandateStages stagesOf(TriageCompanyReadService triaged, UniverseToolContext context,
                                      List<T> companies, Function<T, String> accountIdOf, Function<T, String> nameOf) {
        return triaged.stagesOf(context.workspaceId(), context.projectId(),
                companies.stream().map(accountIdOf).filter(Objects::nonNull).toList(),
                companies.stream().map(nameOf).toList());
    }

    /** Each company with the stage the mandate holds it at, by account id or else by name; null where it holds none. */
    static <T> List<T> staged(TriageCompanyReadService triaged, UniverseToolContext context, List<T> companies,
                              Function<T, String> accountIdOf, Function<T, String> nameOf,
                              BiFunction<T, String, T> inMandateAs) {
        MandateStages stages = stagesOf(triaged, context, companies, accountIdOf, nameOf);
        return companies.stream()
                .map(company -> inMandateAs.apply(company,
                        stages.stageTokenOf(accountIdOf.apply(company), nameOf.apply(company))))
                .toList();
    }
}
