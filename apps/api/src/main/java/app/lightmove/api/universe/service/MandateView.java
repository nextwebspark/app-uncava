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
import java.util.function.UnaryOperator;

/** What the context's mandate says about companies an operation found: off limits, or already filed at a stage. */
final class MandateView {

    private MandateView() {
    }

    static Set<String> offLimits(StrategyService strategies, UniverseToolContext context) {
        return Set.copyOf(strategies.scopeOf(context.workspaceId(), context.projectId()).offLimitsAccountIds());
    }

    /** Each company the off-limits list bars marked so, by account id; one with no account id is never matched. */
    static <T> List<T> markedOffLimits(StrategyService strategies, UniverseToolContext context, List<T> companies,
                                       Function<T, String> accountIdOf, UnaryOperator<T> asOffLimits) {
        if (companies.isEmpty()) {
            return companies;
        }
        Set<String> barred = offLimits(strategies, context);
        return companies.stream()
                .map(company -> isBarred(barred, accountIdOf.apply(company)) ? asOffLimits.apply(company) : company)
                .toList();
    }

    /** The companies among these the off-limits list bars, by account id, in the order given. */
    static <T> List<T> barredAmong(StrategyService strategies, UniverseToolContext context, List<T> companies,
                                   Function<T, String> accountIdOf) {
        if (companies.isEmpty()) {
            return List.of();
        }
        Set<String> barred = offLimits(strategies, context);
        return companies.stream().filter(company -> isBarred(barred, accountIdOf.apply(company))).toList();
    }

    // Set.copyOf answers contains(null) with a NullPointerException, not false.
    static boolean isBarred(Set<String> barred, String accountId) {
        return accountId != null && barred.contains(accountId);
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
