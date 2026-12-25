package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.businessdevelopment.constant.DecisionRole;
import app.lightmove.api.businessdevelopment.dto.AddCompanyPersonRequest;
import app.lightmove.api.businessdevelopment.dto.CompanyPersonResponse;
import app.lightmove.api.businessdevelopment.model.CompanyPerson;
import app.lightmove.api.businessdevelopment.repository.CompanyPersonRepository;
import app.lightmove.api.candidate.model.CompanyContact;
import app.lightmove.api.candidate.model.NewCompanyContact;
import app.lightmove.api.candidate.service.CompanyContactService;
import app.lightmove.api.core.audit.constant.ProjectEventType;
import app.lightmove.api.core.audit.service.AuditService;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.project.model.Client;
import app.lightmove.api.project.service.ClientLookup;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Who the team knows at a company. Taking someone off a company leaves the person, and their history, as they are. */
@Service
@RequiredArgsConstructor
public class CompanyPeopleService {

    private final ClientLookup companies;
    private final CompanyPersonRepository companyPeople;
    private final CompanyContactService contacts;
    private final CompanyDirectoryService directory;
    private final AuditService audit;

    @Transactional
    public CompanyPersonResponse add(UUID userId, UUID workspaceId, UUID companyId, AddCompanyPersonRequest request,
                                     HttpServletRequest httpRequest) {
        Client company = requireLive(workspaceId, companyId);
        UUID personId;
        if (request.existingPersonId() != null) {
            personId = contacts.requireFileable(workspaceId, request.existingPersonId());
        } else {
            if (!request.isSomebodyElse()) {
                refuseNamesakeAt(workspaceId, companyId, request.fullName());
            }
            personId = contacts.file(userId, workspaceId, new NewCompanyContact(request.fullName(), request.title(),
                    company.getName(), request.email(), request.phone()), request.isSomebodyElse());
        }
        CompanyPerson listed = companyPeople.findByWorkspaceIdAndCompanyIdAndPersonId(workspaceId, companyId, personId)
                .orElse(null);
        if (listed == null) {
            companyPeople.save(CompanyPerson.of(workspaceId, companyId, personId, request.decisionRole(), userId));
            record(ProjectEventType.COMPANY_PERSON_ADDED, userId, workspaceId, companyId, personId, httpRequest);
        } else {
            listed.playsPartOf(request.decisionRole());
        }
        return directory.person(workspaceId, companyId, personId);
    }

    @Transactional
    public CompanyPersonResponse changeRole(UUID workspaceId, UUID companyId, UUID personId, DecisionRole role) {
        require(workspaceId, companyId, personId).playsPartOf(role);
        return directory.person(workspaceId, companyId, personId);
    }

    @Transactional
    public void remove(UUID userId, UUID workspaceId, UUID companyId, UUID personId, HttpServletRequest httpRequest) {
        companyPeople.delete(require(workspaceId, companyId, personId));
        record(ProjectEventType.COMPANY_PERSON_REMOVED, userId, workspaceId, companyId, personId, httpRequest);
    }

    /** The workspace's own duplicate question reads positions, and nobody here need be on one. */
    private void refuseNamesakeAt(UUID workspaceId, UUID companyId, String fullName) {
        List<UUID> here = companyPeople.findByWorkspaceIdAndCompanyId(workspaceId, companyId).stream()
                .map(CompanyPerson::getPersonId).toList();
        List<UUID> namesakes = contacts.contactsOf(workspaceId, here).stream()
                .filter(person -> person.fullName().equalsIgnoreCase(fullName.trim()))
                .map(CompanyContact::personId).toList();
        if (!namesakes.isEmpty()) {
            throw ApiException.withProperty(ErrorCode.CANDIDATE_POSSIBLE_DUPLICATE, "personIds", namesakes);
        }
    }

    private CompanyPerson require(UUID workspaceId, UUID companyId, UUID personId) {
        return companyPeople.findByWorkspaceIdAndCompanyIdAndPersonId(workspaceId, companyId, personId)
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

    private void record(ProjectEventType type, UUID userId, UUID workspaceId, UUID companyId, UUID personId,
                        HttpServletRequest httpRequest) {
        audit.event(type).actor(userId).workspace(workspaceId).target("client", companyId).from(httpRequest)
                .detail("personId", personId.toString())
                .record();
    }
}
