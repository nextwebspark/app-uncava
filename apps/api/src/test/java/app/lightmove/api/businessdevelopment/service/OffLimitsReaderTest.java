package app.lightmove.api.businessdevelopment.service;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.businessdevelopment.model.Placement;
import app.lightmove.api.businessdevelopment.model.PlacementTerms;
import app.lightmove.api.businessdevelopment.model.RunningOffLimits;
import app.lightmove.api.project.model.Client;
import app.lightmove.api.project.model.OffLimitsTerm;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class OffLimitsReaderTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 25);

    private final OffLimitsReader reader = new OffLimitsReader();

    @Test
    @DisplayName("a date holds through its last day, and is ending soon within ninety days of it")
    void holdsThroughTheLastDay() {
        Client lastDay = company("Last day", null, OffLimitsTerm.until(TODAY, false));
        Client passed = company("Passed", null, OffLimitsTerm.until(TODAY.minusDays(1), false));
        Client soon = company("Soon", null, OffLimitsTerm.until(TODAY.plusDays(90), false));
        Client later = company("Later", null, OffLimitsTerm.until(TODAY.plusDays(91), false));

        Map<UUID, RunningOffLimits> running = running(List.of(lastDay, passed, soon, later));

        assertThat(running).containsOnlyKeys(lastDay.getId(), soon.getId(), later.getId());
        assertThat(running.get(soon.getId()).endingSoon()).isTrue();
        assertThat(running.get(later.getId()).endingSoon()).isFalse();
    }

    @Test
    @DisplayName("a live search keeps a company off-limits past its date, and stops the date reading as ending soon")
    void aLiveSearchOutlastsTheDate() {
        Client passed = company("Passed", null, OffLimitsTerm.until(TODAY.minusDays(1), false));
        Client soon = company("Soon", null, OffLimitsTerm.until(TODAY.plusDays(5), false));
        Client opened = company("Not off-limits", null, OffLimitsTerm.NONE);

        Map<UUID, RunningOffLimits> running = running(List.of(passed, soon, opened), passed, soon, opened);

        assertThat(running).containsOnlyKeys(passed.getId(), soon.getId());
        assertThat(running.get(passed.getId()).until()).isNull();
        assertThat(running.get(soon.getId()).endingSoon()).isFalse();
    }

    @Test
    @DisplayName("a group's term reaches its companies whatever the case of the name, the longest date shown")
    void theGroupsTermReachesEveryCompany() {
        Client holding = company("Holding", "Meridian Group", OffLimitsTerm.until(TODAY.plusMonths(12), true));
        Client utilities = company("Utilities", "meridian group", OffLimitsTerm.until(TODAY.plusMonths(2), false));
        Client water = company("Water", "MERIDIAN GROUP", OffLimitsTerm.NONE);
        Client outsider = company("Outsider", null, OffLimitsTerm.NONE);

        Map<UUID, RunningOffLimits> running = running(List.of(holding, utilities, water, outsider));

        assertThat(running).containsOnlyKeys(holding.getId(), utilities.getId(), water.getId());
        assertThat(running.get(utilities.getId()).until()).isEqualTo(TODAY.plusMonths(12));
        assertThat(running.get(utilities.getId()).groupCompanyName()).isEqualTo("Holding");
        assertThat(running.get(water.getId()).termCompanyId()).isEqualTo(holding.getId());
        assertThat(running.get(holding.getId()).groupCompanyName()).isNull();
    }

    @Test
    @DisplayName("a term for one company alone stays off the rest of its group")
    void aTermForOneCompanyStaysThere() {
        Client holding = company("Holding", "Meridian Group", OffLimitsTerm.whileLive(false));
        Client water = company("Water", "Meridian Group", OffLimitsTerm.NONE);

        assertThat(running(List.of(holding, water), holding)).containsOnlyKeys(holding.getId());
    }

    @Test
    @DisplayName("a placement keeps its company off-limits for a year, unless a later date was agreed by hand")
    void aPlacementsYearCounts() {
        Client placedAt = company("Placed at", null, OffLimitsTerm.NONE);
        Client agreedLonger = company("Agreed longer", null, OffLimitsTerm.until(TODAY.plusMonths(20), false));
        Client longAgo = company("Long ago", null, OffLimitsTerm.whileLive(false));
        Placement latest = startedOn(placedAt, TODAY.minusMonths(1));
        List<Placement> setting = List.of(startedOn(placedAt, TODAY.minusMonths(6)), latest,
                startedOn(agreedLonger, TODAY), startedOn(longAgo, TODAY.minusMonths(13)));

        Map<UUID, RunningOffLimits> running = reader.running(List.of(placedAt, agreedLonger, longAgo), setting, Set.of(),
                TODAY);

        assertThat(running).containsOnlyKeys(placedAt.getId(), agreedLonger.getId());
        assertThat(running.get(placedAt.getId()).until()).isEqualTo(TODAY.plusMonths(11));
        assertThat(reader.placementSetting(placedAt, setting.subList(0, 2), TODAY)).contains(latest);
        assertThat(running.get(agreedLonger.getId()).until()).isEqualTo(TODAY.plusMonths(20));
        assertThat(reader.termOf(longAgo, setting.subList(3, 4), TODAY)).isEqualTo(OffLimitsTerm.whileLive(false));
    }

    private Map<UUID, RunningOffLimits> running(List<Client> companies, Client... withLivePosition) {
        Set<UUID> live = Arrays.stream(withLivePosition).map(Client::getId)
                .collect(Collectors.toSet());
        return reader.running(companies, List.of(), live, TODAY);
    }

    private static Placement startedOn(Client company, LocalDate start) {
        return Placement.of(company.getWorkspaceId(), company.getId(), UUID.randomUUID(), null,
                new PlacementTerms("Group CFO", start, 12), UUID.randomUUID());
    }

    private static Client company(String name, String groupName, OffLimitsTerm term) {
        Client company = Client.custom(UUID.randomUUID(), name, null, null, null, UUID.randomUUID());
        ReflectionTestUtils.setField(company, "id", UUID.randomUUID());
        company.joinGroup(groupName);
        company.putOffLimits(term);
        return company;
    }
}
