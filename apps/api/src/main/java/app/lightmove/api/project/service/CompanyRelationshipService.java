package app.lightmove.api.project.service;

import app.lightmove.api.core.audit.constant.ProjectEventType;
import app.lightmove.api.core.audit.service.AuditService;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.core.security.rbac.WorkspaceAccess;
import app.lightmove.api.project.constant.CompanyRelationship;
import app.lightmove.api.project.model.Client;
import app.lightmove.api.project.model.CompanyBasics;
import app.lightmove.api.project.model.CompanyStanding;
import app.lightmove.api.project.model.NewClientDetails;
import app.lightmove.api.project.model.OffLimitsTerm;
import app.lightmove.api.project.repository.ClientRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.NamedInterface;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The agency's side of a company record: where it stands, who owns it, its group and its off-limits term. */
@Service
@RequiredArgsConstructor
@NamedInterface(name = "api", propagate = false)
public class CompanyRelationshipService {

    private final ClientRepository clients;
    private final ClientRegistrar registrar;
    private final WorkspaceAccess access;
    private final AuditService audit;
    private final Clock clock;

    @Transactional
    public Client register(UUID userId, UUID workspaceId, NewClientDetails details, String hqCity,
                           CompanyStanding standing, HttpServletRequest httpRequest) {
        refuseNonStaffOwner(workspaceId, standing.ownerUserId());
        Client client = registrar.register(userId, workspaceId, details);
        client.describe(new CompanyBasics(client.getName(), null, details.picksFromUniverse() ? null : hqCity,
                null, null));
        stand(client, standing);
        registrar.recordCreated(userId, workspaceId, client, httpRequest);
        return client;
    }

    @Transactional
    public Client amend(UUID userId, UUID workspaceId, UUID clientId, CompanyBasics basics, CompanyStanding standing,
                        HttpServletRequest httpRequest) {
        Client client = require(workspaceId, clientId);
        if (!basics.name().trim().equalsIgnoreCase(client.getName())) {
            registrar.refuseNameHeld(workspaceId, basics.name().trim());
        }
        refuseNewNonStaffOwner(client, standing.ownerUserId());
        client.describe(basics);
        stand(client, standing);
        recordUpdated(userId, client, "relationship", httpRequest);
        return client;
    }

    /** Without {@code clientSince} a client keeps the date it has; a prospect never has one. */
    @Transactional
    public Client changeStatus(UUID userId, UUID workspaceId, UUID clientId, CompanyRelationship relationship,
                               LocalDate clientSince, HttpServletRequest httpRequest) {
        Client client = require(workspaceId, clientId);
        stand(client, new CompanyStanding(relationship, clientSince == null ? client.getClientSince() : clientSince,
                client.getOwnerUserId(), client.getGroupName()));
        recordUpdated(userId, client, "status", httpRequest);
        return client;
    }

    @Transactional
    public Client handTo(UUID userId, UUID workspaceId, UUID clientId, UUID ownerUserId,
                         HttpServletRequest httpRequest) {
        Client client = require(workspaceId, clientId);
        refuseNewNonStaffOwner(client, ownerUserId);
        client.ownedBy(ownerUserId);
        recordUpdated(userId, client, "owner", httpRequest);
        return client;
    }

    @Transactional
    public Client putOffLimits(UUID userId, UUID workspaceId, UUID clientId, OffLimitsTerm term, String reason,
                               HttpServletRequest httpRequest) {
        Client client = require(workspaceId, clientId);
        client.putOffLimits(term);
        client.setOffLimitsNote(reason == null || reason.isBlank() ? null : reason.trim());
        recordUpdated(userId, client, "offLimits", httpRequest);
        return client;
    }

    /**
     * {@code companyIds} become the whole of {@code clientId}'s group; a company left out of it leaves it. An archived
     * one, which nobody is offered, stays with the group and takes its new name.
     */
    @Transactional
    public Client regroup(UUID userId, UUID workspaceId, UUID clientId, String groupName, List<UUID> companyIds,
                          HttpServletRequest httpRequest) {
        Client client = require(workspaceId, clientId);
        List<Client> members = companyIds.stream().distinct().map(id -> require(workspaceId, id)).toList();
        if (client.getGroupName() != null) {
            clients.findByWorkspaceIdAndGroupNameIgnoreCase(workspaceId, client.getGroupName())
                    .forEach(member -> member.joinGroup(member.isArchived() ? groupName : null));
        }
        client.joinGroup(groupName);
        members.forEach(member -> member.joinGroup(groupName));
        recordUpdated(userId, client, "group", httpRequest);
        return client;
    }

    private void stand(Client client, CompanyStanding standing) {
        client.stand(standing.relationship(),
                standing.relationship() == CompanyRelationship.PROSPECT ? null : standing.clientSince(),
                clock.instant());
        client.ownedBy(standing.ownerUserId());
        client.joinGroup(standing.groupName());
    }

    /** An owner who has since lost their staff role stays named until somebody chooses another. */
    private void refuseNewNonStaffOwner(Client client, UUID ownerUserId) {
        if (ownerUserId != null && !ownerUserId.equals(client.getOwnerUserId())) {
            refuseNonStaffOwner(client.getWorkspaceId(), ownerUserId);
        }
    }

    private void refuseNonStaffOwner(UUID workspaceId, UUID ownerUserId) {
        if (ownerUserId != null && !access.isStaff(ownerUserId, workspaceId)) {
            throw ApiException.withField(ErrorCode.VALIDATION_FAILED, "ownerUserId", "Choose a member of your team");
        }
    }

    private void recordUpdated(UUID userId, Client client, String section, HttpServletRequest httpRequest) {
        audit.event(ProjectEventType.CLIENT_UPDATED)
                .actor(userId).workspace(client.getWorkspaceId()).target("client", client.getId()).from(httpRequest)
                .detail("section", section)
                .record();
    }

    private Client require(UUID workspaceId, UUID clientId) {
        return clients.findByIdAndWorkspaceId(clientId, workspaceId)
                .orElseThrow(() -> ApiException.of(ErrorCode.NOT_FOUND));
    }
}
