package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.businessdevelopment.model.Placement;
import app.lightmove.api.businessdevelopment.model.RunningOffLimits;
import app.lightmove.api.project.model.Client;
import app.lightmove.api.project.model.OffLimitsTerm;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Which companies are off-limits for sourcing today. A company's own term counts, and so does one of its group's that
 * covers the whole group; of several, the one with the latest date is the one to show. A placement's year is read off
 * the placement each time, never written onto the company, so it moves and ends with it and the term agreed by hand is
 * still there beneath.
 */
@Component
class OffLimitsReader {

    static final int ENDING_SOON_DAYS = 90;

    /** The latest date first; a term with no date (a live search) after every dated one. */
    private static final Comparator<RunningTerm> LONGEST_DATE_FIRST = Comparator.comparing(RunningTerm::until,
            Comparator.nullsFirst(Comparator.naturalOrder())).reversed();

    /** {@code setting} are the placements that make their company off-limits. */
    Map<UUID, RunningOffLimits> running(Collection<Client> companies, Collection<Placement> setting,
                                        Set<UUID> withLivePosition, LocalDate today) {
        Map<UUID, List<Placement>> settingAt = setting.stream().collect(Collectors.groupingBy(Placement::getCompanyId));
        List<RunningTerm> terms = companies.stream().map(company -> {
            OffLimitsTerm term = termOf(company, settingAt.getOrDefault(company.getId(), List.of()), today);
            boolean searchIsLive = withLivePosition.contains(company.getId());
            return term.isRunning(searchIsLive, today)
                    ? new RunningTerm(company, searchIsLive, dateStillAhead(term, today)) : null;
        }).filter(Objects::nonNull).toList();
        Map<UUID, RunningTerm> own = terms.stream()
                .collect(Collectors.toMap(term -> term.company().getId(), term -> term));
        Map<String, List<RunningTerm>> coveringGroup = terms.stream()
                .filter(term -> term.company().isOffLimitsCoversGroup() && groupOf(term.company()) != null)
                .collect(Collectors.groupingBy(term -> groupOf(term.company())));

        Map<UUID, RunningOffLimits> running = new HashMap<>();
        for (Client company : companies) {
            RunningTerm longest = longest(own.get(company.getId()),
                    coveringGroup.getOrDefault(groupOf(company), List.of()));
            if (longest != null) {
                running.put(company.getId(), shown(company, longest, today));
            }
        }
        return running;
    }

    /** The company's own term today, its group's aside: the later of the date agreed by hand and its placements'. */
    OffLimitsTerm termOf(Client company, Collection<Placement> settingHere, LocalDate today) {
        return placementSetting(company, settingHere, today)
                .map(placement -> OffLimitsTerm.until(placement.offLimitsUntil(), company.isOffLimitsCoversGroup()))
                .orElseGet(company::offLimits);
    }

    /** The placement whose year is the company's term today; empty while the one agreed by hand is. */
    Optional<Placement> placementSetting(Client company, Collection<Placement> settingHere, LocalDate today) {
        LocalDate agreed = company.getOffLimitsUntil();
        return settingHere.stream().max(Comparator.comparing(Placement::offLimitsUntil))
                .filter(latest -> !latest.offLimitsUntil().isBefore(today))
                .filter(latest -> agreed == null || latest.offLimitsUntil().isAfter(agreed));
    }

    private static RunningTerm longest(RunningTerm own, List<RunningTerm> covering) {
        RunningTerm groups = covering.stream().min(LONGEST_DATE_FIRST).orElse(null);
        if (own == null || groups == null) {
            return own == null ? groups : own;
        }
        boolean groupRunsLonger = groups.until() != null && (own.until() == null || groups.until().isAfter(own.until()));
        return groupRunsLonger ? groups : own;
    }

    private static RunningOffLimits shown(Client company, RunningTerm term, LocalDate today) {
        boolean endingSoon = term.until() != null && !term.searchIsLive()
                && !term.until().isAfter(today.plusDays(ENDING_SOON_DAYS));
        boolean isOwn = term.company().getId().equals(company.getId());
        return new RunningOffLimits(company.getId(), term.until(), endingSoon, term.company().getId(),
                isOwn ? null : term.company().getName());
    }

    static String groupOf(Client company) {
        return company.getGroupName() == null ? null : company.getGroupName().toLowerCase(Locale.ROOT);
    }

    /** Null once passed: a live search is then all that keeps the term running. */
    private static LocalDate dateStillAhead(OffLimitsTerm term, LocalDate today) {
        return term.until() == null || term.until().isBefore(today) ? null : term.until();
    }

    private record RunningTerm(Client company, boolean searchIsLive, LocalDate until) {}
}
