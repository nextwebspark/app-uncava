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
import app.lightmove.api.core.security.rbac.ProjectAction;
import app.lightmove.api.core.time.service.WorkspaceCalendar;
import app.lightmove.api.project.model.Client;
import app.lightmove.api.project.model.Project;
import app.lightmove.api.project.service.ClientLookup;
import app.lightmove.api.project.service.ProjectAccess;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Who the agency placed where. A placement a position makes puts the company off-limits for twelve months from the start
 * date ({@link OffLimitsReader}); one typed in for an earlier year asks. Changing a position's needs a seat on it.
 */
@Service
@RequiredArgsConstructor
public class PlacementService {

    private final ClientLookup companies;
    private final PlacementRepository placements;
    private final CompanyPersonRepository companyPeople;
    private final CompanyPersonFiling filing;
    private final CompanyContactService contacts;
    private final ProjectAccess projectAccess;
    private final CompanyDirectoryService directory;
    private final AuditService audit;
    private final WorkspaceCalendar calendar;

    @Transactional
    public CompanyDetailResponse add(UUID userId, UUID workspaceId, UUID companyId, AddPlacementRequest request,
                                     HttpServletRequest httpRequest) {
        Client company = requireLive(workspaceId, companyId);
        UUID personId = personOf(userId, workspaceId, company, request);
        Placement placement = Placement.of(workspaceId, companyId, personId, null, request.terms(), userId);
        placement.setOffLimits(Boolean.TRUE.equals(request.setOffLimits()));
        file(placement);
        record(ProjectEventType.PLACEMENT_ADDED, userId, placement, httpRequest);
        return directory.companyDetail(userId, workspaceId, companyId);
    }

    @Transactional
    public CompanyDetailResponse edit(UUID userId, UUID workspaceId, UUID companyId, UUID placementId,
                                      EditPlacementRequest request, HttpServletRequest httpRequest) {
        Placement placement = requireToChange(userId, workspaceId, companyId, placementId);
        placement.agree(request.terms());
        record(ProjectEventType.PLACEMENT_UPDATED, userId, placement, httpRequest);
        return directory.companyDetail(userId, workspaceId, companyId);
    }

    @Transactional
    public void remove(UUID userId, UUID workspaceId, UUID companyId, UUID placementId,
                       HttpServletRequest httpRequest) {
        Placement placement = requireToChange(userId, workspaceId, companyId, placementId);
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
        PlacementTerms terms = new PlacementTerms(position.getPositionTitle(),
                calendar.today(position.getWorkspaceId()), Placement.DEFAULT_GUARANTEE_MONTHS);
        Placement placement = Placement.of(position.getWorkspaceId(), position.getClientId(), personId,
                position.getId(), terms, placedBy);
        placement.setOffLimits(true);
        file(placement);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void withdrawFromPosition(UUID workspaceId, UUID projectId, UUID personId) {
        placements.findByWorkspaceIdAndProjectIdAndPersonId(workspaceId, projectId, personId)
                .ifPresent(this::withdraw);
    }

    private void file(Placement placement) {
        placements.saveAndFlush(placement);
        if (companyPeople.findByWorkspaceIdAndCompanyIdAndPersonId(placement.getWorkspaceId(),
                placement.getCompanyId(), placement.getPersonId()).isEmpty()) {
            companyPeople.save(CompanyPerson.placedBy(placement));
        }
    }

    private void withdraw(Placement placement) {
        companyPeople.findByWorkspaceIdAndCompanyId(placement.getWorkspaceId(), placement.getCompanyId()).stream()
                .filter(person -> placement.getId().equals(person.getListedByPlacementId()))
                .forEach(companyPeople::delete);
        placements.delete(placement);
    }

    private UUID personOf(UUID userId, UUID workspaceId, Client company, AddPlacementRequest request) {
        if (request.personId() != null) {
            return contacts.requireFileable(workspaceId, request.personId());
        }
        if (request.personName() == null || request.personName().isBlank()) {
            throw ApiException.withField(ErrorCode.VALIDATION_FAILED, "personName", "Choose someone, or type a name");
        }
        return filing.file(userId, workspaceId, company.getId(), new NewCompanyContact(request.personName(),
                request.roleTitle(), company.getName(), null, null), request.isSomebodyElse());
    }

    /** A position's placement hides its title from whoever is not on it, so they are not offered to overwrite it. */
    private Placement requireToChange(UUID userId, UUID workspaceId, UUID companyId, UUID placementId) {
        Placement placement = placements.findByIdAndWorkspaceIdAndCompanyId(placementId, workspaceId, companyId)
                .orElseThrow(() -> ApiException.of(ErrorCode.NOT_FOUND));
        if (placement.getProjectId() != null) {
            projectAccess.requireAction(userId, workspaceId, placement.getProjectId(), ProjectAction.WORK_EXECUTE);
        }
        return placement;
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
}
