package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.businessdevelopment.dto.AddPlacementRequest;
import app.lightmove.api.businessdevelopment.dto.CompanyDetailResponse;
import app.lightmove.api.businessdevelopment.dto.EditPlacementRequest;
import app.lightmove.api.businessdevelopment.model.CompanyPerson;
import app.lightmove.api.businessdevelopment.model.Placement;
import app.lightmove.api.businessdevelopment.model.PlacementTerms;
import app.lightmove.api.businessdevelopment.repository.CompanyPersonRepository;
import app.lightmove.api.businessdevelopment.repository.PlacementRepository;
import app.lightmove.api.candidate.model.NewCompanyContact;
import app.lightmove.api.candidate.service.CompanyContactService;
import app.lightmove.api.core.audit.constant.ProjectEventType;
import app.lightmove.api.core.audit.service.AuditService;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.project.model.Client;
import app.lightmove.api.project.model.Project;
import app.lightmove.api.project.service.ClientLookup;
import app.lightmove.api.project.service.CompanyRelationshipService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Who the agency placed where. A placement a position makes sets the company's off-limits term for twelve months from
 * the start date, and gives it back if the placement falls through; one typed in for an earlier year asks.
 */
@Service
@RequiredArgsConstructor
public class PlacementService {

    private static final int OFF_LIMITS_MONTHS = 12;

    private final ClientLookup companies;
    private final PlacementRepository placements;
    private final CompanyPersonRepository companyPeople;
    private final CompanyContactService contacts;
    private final CompanyRelationshipService relationships;
    private final CompanyDirectoryService directory;
    private final AuditService audit;
    private final Clock clock;

    @Transactional
    public CompanyDetailResponse add(UUID userId, UUID workspaceId, UUID companyId, AddPlacementRequest request,
                                     HttpServletRequest httpRequest) {
        Client company = requireLive(workspaceId, companyId);
        UUID personId = personOf(userId, workspaceId, company, request);
        Placement placement = file(Placement.of(workspaceId, companyId, personId, null, request.terms(), userId));
        if (Boolean.TRUE.equals(request.setOffLimits())) {
            putOffLimits(placement);
        }
        record(ProjectEventType.PLACEMENT_ADDED, userId, placement, httpRequest);
        return directory.companyDetail(userId, workspaceId, companyId);
    }

    @Transactional
    public CompanyDetailResponse edit(UUID userId, UUID workspaceId, UUID companyId, UUID placementId,
                                      EditPlacementRequest request, HttpServletRequest httpRequest) {
        Placement placement = require(workspaceId, companyId, placementId);
        placement.agree(request.terms());
        if (placement.isSettingOffLimits()) {
            putOffLimits(placement);
        }
        record(ProjectEventType.PLACEMENT_UPDATED, userId, placement, httpRequest);
        return directory.companyDetail(userId, workspaceId, companyId);
    }

    @Transactional
    public void remove(UUID userId, UUID workspaceId, UUID companyId, UUID placementId,
                       HttpServletRequest httpRequest) {
        Placement placement = require(workspaceId, companyId, placementId);
        withdraw(placement);
        record(ProjectEventType.PLACEMENT_REMOVED, userId, placement, httpRequest);
    }

    /** A position's candidate was placed. Marked twice, it is one placement. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void fileFromPosition(Project position, UUID personId, UUID placedBy) {
        if (placements.findByWorkspaceIdAndProjectIdAndPersonId(position.getWorkspaceId(), position.getId(), personId)
                .isPresent()) {
            return;
        }
        PlacementTerms terms = new PlacementTerms(position.getPositionTitle(), today(),
                Placement.DEFAULT_GUARANTEE_MONTHS);
        putOffLimits(file(Placement.of(position.getWorkspaceId(), position.getClientId(), personId, position.getId(),
                terms, placedBy)));
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void withdrawFromPosition(Project position, UUID personId) {
        placements.findByWorkspaceIdAndProjectIdAndPersonId(position.getWorkspaceId(), position.getId(), personId)
                .ifPresent(this::withdraw);
    }

    private Placement file(Placement placement) {
        placements.saveAndFlush(placement);
        if (companyPeople.findByWorkspaceIdAndCompanyIdAndPersonId(placement.getWorkspaceId(),
                placement.getCompanyId(), placement.getPersonId()).isEmpty()) {
            companyPeople.save(CompanyPerson.placedBy(placement));
        }
        return placement;
    }

    private void withdraw(Placement placement) {
        if (placement.isSettingOffLimits()) {
            relationships.withdrawOffLimitsDate(placement.getWorkspaceId(), placement.getCompanyId());
            handOffLimitsBack(placement);
        }
        companyPeople.findByWorkspaceIdAndCompanyId(placement.getWorkspaceId(), placement.getCompanyId()).stream()
                .filter(person -> placement.getId().equals(person.getListedByPlacementId()))
                .forEach(companyPeople::delete);
        placements.delete(placement);
    }

    /**
     * The placement before it had set a year of its own, which may still be running. Only a position's is known to have:
     * one typed in may have been agreed without.
     */
    private void handOffLimitsBack(Placement withdrawn) {
        placements.findByWorkspaceIdAndCompanyIdOrderByStartDateDesc(withdrawn.getWorkspaceId(),
                        withdrawn.getCompanyId()).stream()
                .filter(earlier -> earlier.getProjectId() != null && !earlier.getId().equals(withdrawn.getId()))
                .findFirst()
                .ifPresent(this::putOffLimits);
    }

    /** The latest placement's date is the company's; one long past sets nothing. */
    private void putOffLimits(Placement placement) {
        LocalDate until = placement.getStartDate().plusMonths(OFF_LIMITS_MONTHS);
        boolean set = !until.isBefore(today()) && relationships.extendOffLimits(placement.getWorkspaceId(),
                placement.getCompanyId(), until, placement.isSettingOffLimits());
        if (set) {
            placements.findByWorkspaceIdAndCompanyIdAndSettingOffLimitsTrue(placement.getWorkspaceId(),
                    placement.getCompanyId()).forEach(earlier -> earlier.setOffLimits(false));
            placement.setOffLimits(true);
        }
    }

    private UUID personOf(UUID userId, UUID workspaceId, Client company, AddPlacementRequest request) {
        if (request.personId() != null) {
            return contacts.requireFileable(workspaceId, request.personId());
        }
        if (request.personName() == null || request.personName().isBlank()) {
            throw ApiException.withField(ErrorCode.VALIDATION_FAILED, "personName", "Choose someone, or type a name");
        }
        return contacts.file(userId, workspaceId, new NewCompanyContact(request.personName(), request.roleTitle(),
                company.getName(), null, null), false);
    }

    private Placement require(UUID workspaceId, UUID companyId, UUID placementId) {
        return placements.findByIdAndWorkspaceIdAndCompanyId(placementId, workspaceId, companyId)
                .orElseThrow(() -> ApiException.of(ErrorCode.NOT_FOUND));
    }

    private Client requireLive(UUID workspaceId, UUID companyId) {
        Client company = companies.findByIdAndWorkspaceId(companyId, workspaceId)
                .orElseThrow(() -> ApiException.of(ErrorCode.NOT_FOUND));
        if (company.isArchived()) {
            throw ApiException.of(ErrorCode.CLIENT_ARCHIVED);
        }
        return company;
    }

    private void record(ProjectEventType type, UUID userId, Placement placement, HttpServletRequest httpRequest) {
        audit.event(type).actor(userId).workspace(placement.getWorkspaceId())
                .target("client", placement.getCompanyId()).from(httpRequest)
                .detail("placementId", placement.getId().toString())
                .record();
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(ZoneOffset.UTC));
    }
}
