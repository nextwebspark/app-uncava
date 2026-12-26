package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.businessdevelopment.dto.AddCompanyRequest;
import app.lightmove.api.businessdevelopment.dto.ChangeCompanyStatusRequest;
import app.lightmove.api.businessdevelopment.dto.CompanyDetailResponse;
import app.lightmove.api.businessdevelopment.dto.EditCompanyRequest;
import app.lightmove.api.businessdevelopment.dto.LinkGroupRequest;
import app.lightmove.api.businessdevelopment.dto.SetCompanyOwnerRequest;
import app.lightmove.api.businessdevelopment.dto.SetOffLimitsRequest;
import app.lightmove.api.businessdevelopment.repository.PlacementRepository;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.core.time.service.WorkspaceCalendar;
import app.lightmove.api.project.constant.OffLimitsMode;
import app.lightmove.api.project.model.Client;
import app.lightmove.api.project.model.OffLimitsTerm;
import app.lightmove.api.project.service.CompanyRelationshipService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The Companies page's changes to a company itself, each answering the drawer as it now stands. */
@Service
@RequiredArgsConstructor
public class CompanyRecordService {

    private final CompanyRelationshipService relationships;
    private final CompanyDirectoryService directory;
    private final PlacementRepository placements;
    private final WorkspaceCalendar calendar;

    @Transactional
    public CompanyDetailResponse add(UUID userId, UUID workspaceId, AddCompanyRequest request,
                                     HttpServletRequest httpRequest) {
        refuseFutureStart(workspaceId, request.clientSince());
        Client added = relationships.register(userId, workspaceId, request.details(), request.city(),
                request.standing(), httpRequest);
        return directory.companyDetail(userId, workspaceId, added.getId());
    }

    @Transactional
    public CompanyDetailResponse edit(UUID userId, UUID workspaceId, UUID companyId, EditCompanyRequest request,
                                      HttpServletRequest httpRequest) {
        refuseFutureStart(workspaceId, request.clientSince());
        relationships.amend(userId, workspaceId, companyId, request.basics(), request.standing(), httpRequest);
        return directory.companyDetail(userId, workspaceId, companyId);
    }

    @Transactional
    public CompanyDetailResponse changeStatus(UUID userId, UUID workspaceId, UUID companyId,
                                              ChangeCompanyStatusRequest request, HttpServletRequest httpRequest) {
        refuseFutureStart(workspaceId, request.clientSince());
        relationships.changeStatus(userId, workspaceId, companyId, request.relationship(), request.clientSince(),
                httpRequest);
        return directory.companyDetail(userId, workspaceId, companyId);
    }

    @Transactional
    public CompanyDetailResponse setOwner(UUID userId, UUID workspaceId, UUID companyId,
                                          SetCompanyOwnerRequest request, HttpServletRequest httpRequest) {
        relationships.handTo(userId, workspaceId, companyId, request.ownerUserId(), httpRequest);
        return directory.companyDetail(userId, workspaceId, companyId);
    }

    @Transactional
    public CompanyDetailResponse setOffLimits(UUID userId, UUID workspaceId, UUID companyId,
                                              SetOffLimitsRequest request, HttpServletRequest httpRequest) {
        OffLimitsTerm term = termOf(workspaceId, request);
        relationships.putOffLimits(userId, workspaceId, companyId, term, request.reason(), httpRequest);
        // Agreed by hand from here on: no placement made before it adds to it.
        placements.findByWorkspaceIdAndCompanyIdAndSettingOffLimitsTrue(workspaceId, companyId)
                .forEach(placement -> placement.setOffLimits(false));
        return directory.companyDetail(userId, workspaceId, companyId);
    }

    @Transactional
    public CompanyDetailResponse linkGroup(UUID userId, UUID workspaceId, UUID companyId, LinkGroupRequest request,
                                           HttpServletRequest httpRequest) {
        boolean named = request.groupName() != null && !request.groupName().isBlank();
        if (!named && !request.companyIds().isEmpty()) {
            throw ApiException.withField(ErrorCode.VALIDATION_FAILED, "groupName", "Name the group");
        }
        relationships.regroup(userId, workspaceId, companyId, named ? request.groupName() : null,
                request.companyIds(), httpRequest);
        return directory.companyDetail(userId, workspaceId, companyId);
    }

    private OffLimitsTerm termOf(UUID workspaceId, SetOffLimitsRequest request) {
        if (request.mode() == OffLimitsMode.UNTIL) {
            if (request.until() == null || request.until().isBefore(calendar.today(workspaceId))) {
                throw ApiException.withField(ErrorCode.VALIDATION_FAILED, "until", "Choose a date that hasn't passed");
            }
            return OffLimitsTerm.until(request.until(), request.forWholeGroup());
        }
        return request.mode() == OffLimitsMode.WHILE_LIVE ? OffLimitsTerm.whileLive(request.forWholeGroup())
                : OffLimitsTerm.NONE;
    }

    private void refuseFutureStart(UUID workspaceId, LocalDate clientSince) {
        // A day of grace: the caller's today may be ahead of the workspace's.
        if (clientSince != null && clientSince.isAfter(calendar.today(workspaceId).plusDays(1))) {
            throw ApiException.withField(ErrorCode.VALIDATION_FAILED, "clientSince",
                    "Choose a date that isn't in the future");
        }
    }
}
