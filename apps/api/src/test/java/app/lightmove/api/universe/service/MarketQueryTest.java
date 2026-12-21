package app.lightmove.api.universe.service;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.strategy.model.CompanyExclusion;
import app.lightmove.api.strategy.model.CompanyScope;
import app.lightmove.api.strategy.model.NumericRange;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** That what the model asked for becomes the scope the market reads, and nothing more. */
class MarketQueryTest {

    @Test
    @DisplayName("a named country and industry land on their own axes")
    void placesTheAxesItWasGiven() {
        CompanyScope scope = MarketQuery.scopeOf(List.of("Saudi Arabia"), List.of("oil & energy"), null, null, null, null, List.of());

        assertThat(scope.countries()).containsExactly("Saudi Arabia");
        assertThat(scope.industries()).containsExactly("oil & energy");
    }

    @Test
    @DisplayName("the position's off-limits companies are excluded by the scope itself, before the page is cut")
    void carriesTheOffLimitsList() {
        CompanyScope scope = MarketQuery.scopeOf(List.of("Qatar"), null, null, null, null, null, Set.of("barred"));

        assertThat(scope.offLimitsAccountIds()).containsExactly("barred");
        assertThat(scope.withoutOffLimits().offLimitsAccountIds()).isEmpty();
    }

    @Test
    @DisplayName("counting what the off-limits list left out keeps every other criterion of the search")
    void dropsOnlyTheOffLimitsListToCountWhatItLeftOut() {
        CompanyExclusion triaged = new CompanyExclusion("apollo_account_id <> :filed", Map.of("filed", "lulu"));
        CompanyScope everything = new CompanyScope(List.of("retail"), List.of("watches"), List.of("b2c"),
                List.of("Qatar"), List.of("51-200"), List.of("100m-500m"), new NumericRange(10L, 20L),
                new NumericRange(1L, 2L), List.of("barred"), triaged, "Lulu");

        assertThat(everything.withoutOffLimits()).isEqualTo(new CompanyScope(List.of("retail"), List.of("watches"),
                List.of("b2c"), List.of("Qatar"), List.of("51-200"), List.of("100m-500m"), new NumericRange(10L, 20L),
                new NumericRange(1L, 2L), List.of(), triaged, "Lulu"));
    }

    @Test
    @DisplayName("headcount becomes a numeric range, and no band slug is invented for it")
    void readsHeadcountAsANumericRange() {
        CompanyScope scope = MarketQuery.scopeOf(null, null, null, null, 1_000L, 5_000L, List.of());

        assertThat(scope.employeeRange()).isEqualTo(new NumericRange(1_000L, 5_000L));
        assertThat(scope.employeeBands())
                .as("the bands are a vocabulary the model was never taught; the range is what it said")
                .isEmpty();
    }

    @Test
    @DisplayName("an omitted axis constrains nothing")
    void leavesAnOmittedAxisOpen() {
        CompanyScope scope = MarketQuery.scopeOf(List.of("Saudi Arabia"), null, null, null, null, null, List.of());

        // Empty is CompanyScope's "no constraint on this axis". A blank string reaching a list would
        // read as a constraint nothing satisfies, so the question would come back with zero rows and
        // no sign of why.
        assertThat(scope.industries()).isEmpty();
        assertThat(scope.keywords()).isEmpty();
        assertThat(scope.employeeRange()).isNull();
        assertThat(scope.revenueRange()).isNull();
        assertThat(scope.nameQuery()).isNull();
    }

    @Test
    @DisplayName("a blank argument is an omitted one")
    void treatsABlankArgumentAsOmitted() {
        CompanyScope scope = MarketQuery.scopeOf(List.of("  "), List.of(""), null, null, null, null, List.of());

        assertThat(scope.countries()).isEmpty();
        assertThat(scope.industries()).isEmpty();
    }

    @Test
    @DisplayName("several values on one axis are stripped, de-duplicated and capped")
    void cleansSeveralValues() {
        CompanyScope scope = MarketQuery.scopeOf(
                List.of(" Qatar", "Qatar", "Oman", "Kuwait", "Bahrain", "Saudi Arabia", "Egypt"),
                List.of("retail", "retail "), null, null, null, null, List.of());

        assertThat(scope.countries()).containsExactly("Qatar", "Oman", "Kuwait", "Bahrain", "Saudi Arabia");
        assertThat(scope.industries()).containsExactly("retail");
    }
}
