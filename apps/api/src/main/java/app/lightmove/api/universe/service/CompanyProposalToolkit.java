package app.lightmove.api.universe.service;

import app.lightmove.api.core.config.LightMoveProperties;
import app.lightmove.api.companyuniverse.model.CompanyRow;
import app.lightmove.api.companyuniverse.service.ApolloCompanyQueryService;
import app.lightmove.api.strategy.service.StrategyService;
import app.lightmove.api.triagecompany.model.CapturedCompanyDetails;
import app.lightmove.api.triagecompany.service.TriageCompanyReadService;
import app.lightmove.api.universe.model.ProposableCompany;
import app.lightmove.api.universe.model.UniverseToolContext;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.modulith.NamedInterface;
import org.springframework.stereotype.Service;

/** The companies a proposal may put forward, each vetted against the universe, the researched pages and the mandate. */
@Service
@NamedInterface(name = "api", propagate = false)
public class CompanyProposalToolkit {

    private final ApolloCompanyQueryService market;
    private final StrategyService strategies;
    private final TriageCompanyReadService triaged;
    private final int maxRows;

    public CompanyProposalToolkit(ApolloCompanyQueryService market, StrategyService strategies,
                                  TriageCompanyReadService triaged, LightMoveProperties properties) {
        this.market = market;
        this.strategies = strategies;
        this.triaged = triaged;
        this.maxRows = properties.assistant().toolRowLimit();
    }

    /**
     * Names and figures come from the universe row or a researched page, so a proposal never shows a company the
     * caller made up: a slug counts only as a key of {@code researchedPages}. A company the mandate already holds
     * stays, with its stage, after the new ones; off-limits and unknown ids are left out.
     */
    public List<ProposableCompany> proposableCompanies(UniverseToolContext context, List<String> keys,
                                                       ResearchedPages researched,
                                                       Map<String, String> operatedBrands) {
        Set<String> offLimits = MandateView.offLimits(strategies, context);
        Map<String, CapturedCompanyDetails> researchedPages = researched.bySlug();

        List<String> accountIds = keys.stream().filter(key -> !researchedPages.containsKey(key)).toList();
        Stream<ProposableCompany> fromUniverse = accountIds.isEmpty() ? Stream.empty()
                : market.byAccountIds(accountIds).stream()
                        .filter(row -> !offLimits.contains(row.apolloAccountId()))
                        .map(row -> fromUniverse(row, operatedBrands.get(row.apolloAccountId())));
        Stream<ProposableCompany> fromLinkedIn = keys.stream()
                .filter(researchedPages::containsKey)
                .map(slug -> fromLinkedIn(slug, researchedPages.get(slug), operatedBrands.get(slug)));

        List<ProposableCompany> found = Stream.concat(fromUniverse, fromLinkedIn).toList();
        return MandateView.staged(triaged, context, found, ProposableCompany::apolloAccountId,
                        ProposableCompany::companyName, ProposableCompany::inMandateAs).stream()
                .sorted(Comparator.comparing(ProposableCompany::alreadyInMandate)
                        .thenComparing(ProposableCompany::employees,
                                Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(maxRows)
                .toList();
    }

    private static ProposableCompany fromUniverse(CompanyRow row, String operates) {
        return new ProposableCompany(row.apolloAccountId(), null, row.companyName(), row.companyCountry(),
                row.numEmployees(), row.logoUrl(), operates, null);
    }

    private static ProposableCompany fromLinkedIn(String slug, CapturedCompanyDetails page, String operates) {
        return new ProposableCompany(null, slug, page.companyName(), page.companyCountry(),
                page.numEmployees(), page.logoUrl(), operates, null);
    }
}
