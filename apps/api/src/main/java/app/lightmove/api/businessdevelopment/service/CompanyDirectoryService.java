package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.businessdevelopment.constant.DecisionRole;
import app.lightmove.api.businessdevelopment.dto.ColleagueResponse;
import app.lightmove.api.businessdevelopment.dto.CompanyActivityResponse;
import app.lightmove.api.businessdevelopment.dto.CompanyColleagueResponse;
import app.lightmove.api.businessdevelopment.dto.CompanyDetailResponse;
import app.lightmove.api.businessdevelopment.dto.CompanyPersonResponse;
import app.lightmove.api.businessdevelopment.dto.CompanyRowResponse;
import app.lightmove.api.businessdevelopment.dto.LastContactResponse;
import app.lightmove.api.businessdevelopment.dto.OffLimitsCompanyResponse;
import app.lightmove.api.businessdevelopment.dto.OffLimitsResponse;
import app.lightmove.api.businessdevelopment.dto.OffLimitsTermResponse;
import app.lightmove.api.businessdevelopment.dto.PlacementResponse;
import app.lightmove.api.businessdevelopment.model.ColleagueContact;
import app.lightmove.api.businessdevelopment.model.CompanyContactEvent;
import app.lightmove.api.businessdevelopment.model.CompanyContactSummary;
import app.lightmove.api.businessdevelopment.model.CompanyPerson;
import app.lightmove.api.businessdevelopment.model.PersonLastContact;
import app.lightmove.api.businessdevelopment.model.Placement;
import app.lightmove.api.businessdevelopment.model.RunningOffLimits;
import app.lightmove.api.businessdevelopment.repository.CompanyContactQuery;
import app.lightmove.api.businessdevelopment.repository.CompanyPersonRepository;
import app.lightmove.api.businessdevelopment.repository.PlacementRepository;
import app.lightmove.api.candidate.model.CompanyContact;
import app.lightmove.api.candidate.service.CompanyContactService;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.core.security.model.User;
import app.lightmove.api.core.security.rbac.ProjectAction;
import app.lightmove.api.core.security.repository.UserRepository;
import app.lightmove.api.project.model.Client;
import app.lightmove.api.project.model.OffLimitsTerm;
import app.lightmove.api.project.service.ClientLookup;
import app.lightmove.api.project.service.ProjectAccess;
import app.lightmove.api.project.service.ProjectLookup;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads the Companies page: every company, everyone at them, and one company's drawer. */
@Service
@RequiredArgsConstructor
public class CompanyDirectoryService {

    private static final Duration QUIET_AFTER = Duration.ofDays(90);
    private static final int NAMES_ON_A_ROW = 3;
    private static final int ACTIVITY_LINES = 100;

    private final ClientLookup companies;
    private final ProjectLookup projects;
    private final ProjectAccess projectAccess;
    private final CompanyPersonRepository companyPeople;
    private final PlacementRepository placements;
    private final CompanyContactQuery contact;
    private final CompanyContactService contacts;
    private final OffLimitsReader offLimits;
    private final UserRepository users;
    private final Clock clock;

    /** Archived ones too, marked: the page lists them apart, to be restored. */
    @Transactional(readOnly = true)
    public List<CompanyRowResponse> companies(UUID workspaceId) {
        List<Client> all = companies.findAllOfWorkspace(workspaceId);
        return rowsOf(workspaceId, all, all);
    }

    @Transactional(readOnly = true)
    public CompanyDetailResponse companyDetail(UUID callerId, UUID workspaceId, UUID companyId) {
        Client company = require(workspaceId, companyId);
        CompanyRowResponse row = rowsOf(workspaceId, List.of(company), companies.findAllOfWorkspace(workspaceId))
                .getFirst();
        List<PlacementResponse> placed = placementsOf(callerId, workspaceId, companyId);
        return new CompanyDetailResponse(row, termOf(company, placementOfTerm(workspaceId, companyId, placed)), colleaguesOf(workspaceId, companyId), placed);
    }

    /** Everyone at every live company. */
    @Transactional(readOnly = true)
    public List<CompanyPersonResponse> people(UUID workspaceId) {
        Set<UUID> live = companies.findAllOfWorkspace(workspaceId).stream()
                .filter(company -> !company.isArchived()).map(Client::getId).collect(Collectors.toSet());
        return peopleOf(workspaceId, companyPeople.findByWorkspaceIdOrderByCreatedAtAsc(workspaceId).stream()
                .filter(person -> live.contains(person.getCompanyId())).toList());
    }

    @Transactional(readOnly = true)
    public CompanyPersonResponse person(UUID workspaceId, UUID companyId, UUID personId) {
        return companyPeople.findByWorkspaceIdAndCompanyIdAndPersonId(workspaceId, companyId, personId)
                .map(person -> peopleOf(workspaceId, List.of(person)).getFirst())
                .orElseThrow(() -> ApiException.of(ErrorCode.NOT_FOUND));
    }

    @Transactional(readOnly = true)
    public List<CompanyActivityResponse> activity(UUID workspaceId, UUID companyId) {
        require(workspaceId, companyId);
        List<CompanyContactEvent> lines = contact.latest(workspaceId, companyId, clock.instant(), ACTIVITY_LINES);
        Map<UUID, CompanyContact> people = contactsById(workspaceId,
                lines.stream().map(CompanyContactEvent::personId));
        Map<UUID, User> colleagues = usersById(lines.stream().map(CompanyContactEvent::colleagueId));
        return lines.stream()
                .map(line -> new CompanyActivityResponse(line.personId(), nameOf(people, line.personId()),
                        ColleagueResponse.of(colleagues.get(line.colleagueId())), line.kind(), line.at()))
                .toList();
    }

    /** What may not be sourced today, for Strategy and Find executives to flag. An archived company's term still holds. */
    @Transactional(readOnly = true)
    public List<OffLimitsCompanyResponse> offLimits(UUID workspaceId) {
        List<Client> all = companies.findAllOfWorkspace(workspaceId);
        Map<UUID, RunningOffLimits> running = runningAmong(workspaceId, all);
        return all.stream().filter(company -> running.containsKey(company.getId()))
                .map(company -> new OffLimitsCompanyResponse(company.getId(), company.getName(),
                        company.universeAccountId(), company.getDomain(),
                        OffLimitsResponse.of(running.get(company.getId()))))
                .toList();
    }

    /** {@code all} is the whole workspace's: a company may be off-limits through another of its group. */
    private List<CompanyRowResponse> rowsOf(UUID workspaceId, List<Client> shown, List<Client> all) {
        Instant now = clock.instant();
        Map<UUID, RunningOffLimits> running = runningAmong(workspaceId, all);
        Map<UUID, CompanyContactSummary> touched = contact.perCompany(workspaceId, now,
                        now.atOffset(ZoneOffset.UTC).minusMonths(12).toInstant()).stream()
                .collect(Collectors.toMap(CompanyContactSummary::companyId, Function.identity()));
        Map<UUID, List<CompanyPerson>> deciders = companyPeople.findByWorkspaceIdOrderByCreatedAtAsc(workspaceId)
                .stream().filter(person -> person.getDecisionRole() == DecisionRole.DECISION_MAKER)
                .collect(Collectors.groupingBy(CompanyPerson::getCompanyId));
        Map<UUID, CompanyContact> named = contactsById(workspaceId, shown.stream()
                .flatMap(company -> firstNames(deciders.get(company.getId()))));
        Map<UUID, User> owners = usersById(shown.stream().map(Client::getOwnerUserId));
        return shown.stream()
                .map(company -> rowOf(company, touched.get(company.getId()), running.get(company.getId()),
                        deciders.getOrDefault(company.getId(), List.of()), named,
                        owners.get(company.getOwnerUserId()), now))
                .toList();
    }

    private static CompanyRowResponse rowOf(Client company, CompanyContactSummary touched, RunningOffLimits running,
                                            List<CompanyPerson> deciders, Map<UUID, CompanyContact> named, User owner,
                                            Instant now) {
        return new CompanyRowResponse(company.getId(), company.getName(), company.getLogoUrl(), company.getSector(),
                company.getHqCity(), company.getHqCountry(), company.getDomain(), company.universeAccountId(),
                company.getGroupName(), company.getRelationship(), company.getClientSince(),
                ColleagueResponse.of(owner),
                firstNames(deciders).map(id -> nameOf(named, id)).filter(Objects::nonNull).toList(), deciders.size(),
                touched == null ? null : new LastContactResponse(touched.lastKind(), touched.lastAt()),
                touched != null && !touched.lastAt().isAfter(now.minus(QUIET_AFTER)),
                touched == null ? 0 : touched.meetingsInYear(), OffLimitsResponse.of(running),
                company.getArchivedAt());
    }

    private static Stream<UUID> firstNames(List<CompanyPerson> deciders) {
        return deciders == null ? Stream.empty()
                : deciders.stream().limit(NAMES_ON_A_ROW).map(CompanyPerson::getPersonId);
    }

    private List<CompanyPersonResponse> peopleOf(UUID workspaceId, List<CompanyPerson> listed) {
        Map<UUID, CompanyContact> known = contactsById(workspaceId, listed.stream().map(CompanyPerson::getPersonId));
        Map<UUID, PersonLastContact> touched = contact.perPerson(workspaceId, clock.instant()).stream()
                .collect(Collectors.toMap(PersonLastContact::personId, Function.identity()));
        Set<PlacedPerson> placed = placements.findByWorkspaceId(workspaceId).stream()
                .map(placement -> new PlacedPerson(placement.getCompanyId(), placement.getPersonId()))
                .collect(Collectors.toSet());
        return listed.stream().filter(person -> known.containsKey(person.getPersonId())).map(person -> {
            CompanyContact who = known.get(person.getPersonId());
            PersonLastContact last = touched.get(person.getPersonId());
            return new CompanyPersonResponse(person.getCompanyId(), who.personId(), who.fullName(), who.title(),
                    person.getDecisionRole(),
                    placed.contains(new PlacedPerson(person.getCompanyId(), person.getPersonId())),
                    last == null ? null : new LastContactResponse(last.kind(), last.at()),
                    who.hasEmail(), who.hasPhone(), who.doNotContact());
        }).toList();
    }

    private List<CompanyColleagueResponse> colleaguesOf(UUID workspaceId, UUID companyId) {
        List<ColleagueContact> knowing = contact.perColleague(workspaceId, companyId, clock.instant());
        Map<UUID, User> colleagues = usersById(knowing.stream().map(ColleagueContact::userId));
        return knowing.stream().filter(one -> colleagues.containsKey(one.userId()))
                .map(one -> new CompanyColleagueResponse(ColleagueResponse.of(colleagues.get(one.userId())),
                        one.meetings(), one.lastAt()))
                .toList();
    }

    /** A placement made on a position the caller is not on is listed without its title, as everywhere else. */
    private List<PlacementResponse> placementsOf(UUID callerId, UUID workspaceId, UUID companyId) {
        List<Placement> made = placements.findByWorkspaceIdAndCompanyIdOrderByStartDateDesc(workspaceId, companyId);
        Map<UUID, CompanyContact> people = contactsById(workspaceId, made.stream().map(Placement::getPersonId));
        Set<UUID> nameable = projectAccess.projectsWithAction(callerId, workspaceId,
                made.stream().map(Placement::getProjectId).filter(Objects::nonNull).distinct().toList(),
                ProjectAction.WORK_EXECUTE);
        return made.stream()
                .map(placement -> new PlacementResponse(placement.getId(), placement.getPersonId(),
                        nameOf(people, placement.getPersonId()),
                        placement.getProjectId() == null || nameable.contains(placement.getProjectId())
                                ? placement.getRoleTitle() : null,
                        placement.getStartDate(), placement.getGuaranteeMonths(), placement.guaranteeUntil(),
                        placement.getProjectId()))
                .toList();
    }

    private String placementOfTerm(UUID workspaceId, UUID companyId, List<PlacementResponse> placed) {
        Set<UUID> setting = placements.findByWorkspaceIdAndCompanyIdAndSettingOffLimitsTrue(workspaceId, companyId)
                .stream().map(Placement::getId).collect(Collectors.toSet());
        return placed.stream().filter(placement -> setting.contains(placement.id()))
                .map(PlacementResponse::roleTitle).filter(Objects::nonNull).findFirst().orElse(null);
    }

    private static OffLimitsTermResponse termOf(Client company, String placementRole) {
        OffLimitsTerm term = company.offLimits();
        return new OffLimitsTermResponse(term.mode(), term.until(), term.coversGroup(), company.getOffLimitsNote(),
                placementRole);
    }

    private Map<UUID, RunningOffLimits> runningAmong(UUID workspaceId, List<Client> all) {
        return offLimits.running(all, projects.clientIdsWithLivePosition(workspaceId), today());
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(ZoneOffset.UTC));
    }

    private Client require(UUID workspaceId, UUID companyId) {
        return companies.findByIdAndWorkspaceId(companyId, workspaceId)
                .orElseThrow(() -> ApiException.of(ErrorCode.NOT_FOUND));
    }

    private Map<UUID, CompanyContact> contactsById(UUID workspaceId, Stream<UUID> personIds) {
        return contacts.contactsOf(workspaceId, distinct(personIds)).stream()
                .collect(Collectors.toMap(CompanyContact::personId, Function.identity()));
    }

    private Map<UUID, User> usersById(Stream<UUID> userIds) {
        return users.findAllById(distinct(userIds)).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
    }

    private static Collection<UUID> distinct(Stream<UUID> ids) {
        return ids.filter(Objects::nonNull).collect(Collectors.toSet());
    }

    private static String nameOf(Map<UUID, CompanyContact> people, UUID personId) {
        CompanyContact person = personId == null ? null : people.get(personId);
        return person == null ? null : person.fullName();
    }

    private record PlacedPerson(UUID companyId, UUID personId) {}
}
