package app.lightmove.api.businessdevelopment.controller;

import app.lightmove.api.businessdevelopment.dto.AddCompanyPersonRequest;
import app.lightmove.api.businessdevelopment.dto.AddCompanyRequest;
import app.lightmove.api.businessdevelopment.dto.AddPlacementRequest;
import app.lightmove.api.businessdevelopment.dto.ChangeCompanyStatusRequest;
import app.lightmove.api.businessdevelopment.dto.ChangeDecisionRoleRequest;
import app.lightmove.api.businessdevelopment.dto.CompanyActivityResponse;
import app.lightmove.api.businessdevelopment.dto.CompanyDetailResponse;
import app.lightmove.api.businessdevelopment.dto.CompanyPersonResponse;
import app.lightmove.api.businessdevelopment.dto.CompanyRowResponse;
import app.lightmove.api.businessdevelopment.dto.EditCompanyRequest;
import app.lightmove.api.businessdevelopment.dto.EditPlacementRequest;
import app.lightmove.api.businessdevelopment.dto.LinkGroupRequest;
import app.lightmove.api.businessdevelopment.dto.OffLimitsCompanyResponse;
import app.lightmove.api.businessdevelopment.dto.SetCompanyOwnerRequest;
import app.lightmove.api.businessdevelopment.dto.SetOffLimitsRequest;
import app.lightmove.api.businessdevelopment.service.CompanyDirectoryService;
import app.lightmove.api.businessdevelopment.service.CompanyPeopleService;
import app.lightmove.api.businessdevelopment.service.CompanyRecordService;
import app.lightmove.api.businessdevelopment.service.PlacementService;
import app.lightmove.api.core.security.model.AuthPrincipal;
import app.lightmove.api.core.security.rbac.RequireWorkspacePermission;
import app.lightmove.api.core.security.rbac.WorkspaceAction;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * An agency's companies. A route about the company itself is gated as the client registry is
 * ({@code CLIENT_RECORD_MANAGE}), one that names its people as the workspace's people are
 * ({@code CANDIDATE_POOL_MANAGE}); every staff member holds both and a client representative neither.
 */
@RestController
@RequestMapping("/api/v1/business-development")
@RequiredArgsConstructor
public class CompaniesController {

    private final CompanyDirectoryService directory;
    private final CompanyRecordService records;
    private final CompanyPeopleService people;
    private final PlacementService placements;

    @GetMapping("/companies")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    public List<CompanyRowResponse> companies(@AuthenticationPrincipal AuthPrincipal principal) {
        return directory.companies(principal.requireWorkspaceId());
    }

    @GetMapping("/people")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    public List<CompanyPersonResponse> people(@AuthenticationPrincipal AuthPrincipal principal) {
        return directory.people(principal.requireWorkspaceId());
    }

    @GetMapping("/off-limits")
    @RequireWorkspacePermission(WorkspaceAction.CLIENT_RECORD_MANAGE)
    public List<OffLimitsCompanyResponse> offLimits(@AuthenticationPrincipal AuthPrincipal principal) {
        return directory.offLimits(principal.requireWorkspaceId());
    }

    @PostMapping("/companies")
    @RequireWorkspacePermission(WorkspaceAction.CLIENT_RECORD_MANAGE)
    @ResponseStatus(HttpStatus.CREATED)
    public CompanyDetailResponse add(@AuthenticationPrincipal AuthPrincipal principal,
                                     @Valid @RequestBody AddCompanyRequest request, HttpServletRequest httpRequest) {
        return records.add(principal.userId(), principal.requireWorkspaceId(), request, httpRequest);
    }

    @GetMapping("/companies/{companyId}")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    public CompanyDetailResponse company(@AuthenticationPrincipal AuthPrincipal principal,
                                         @PathVariable UUID companyId) {
        return directory.companyDetail(principal.userId(), principal.requireWorkspaceId(), companyId);
    }

    @PutMapping("/companies/{companyId}")
    @RequireWorkspacePermission(WorkspaceAction.CLIENT_RECORD_MANAGE)
    public CompanyDetailResponse edit(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID companyId,
                                      @Valid @RequestBody EditCompanyRequest request,
                                      HttpServletRequest httpRequest) {
        return records.edit(principal.userId(), principal.requireWorkspaceId(), companyId, request, httpRequest);
    }

    @PutMapping("/companies/{companyId}/status")
    @RequireWorkspacePermission(WorkspaceAction.CLIENT_RECORD_MANAGE)
    public CompanyDetailResponse changeStatus(@AuthenticationPrincipal AuthPrincipal principal,
                                              @PathVariable UUID companyId,
                                              @Valid @RequestBody ChangeCompanyStatusRequest request,
                                              HttpServletRequest httpRequest) {
        return records.changeStatus(principal.userId(), principal.requireWorkspaceId(), companyId, request,
                httpRequest);
    }

    @PutMapping("/companies/{companyId}/owner")
    @RequireWorkspacePermission(WorkspaceAction.CLIENT_RECORD_MANAGE)
    public CompanyDetailResponse setOwner(@AuthenticationPrincipal AuthPrincipal principal,
                                          @PathVariable UUID companyId,
                                          @RequestBody SetCompanyOwnerRequest request,
                                          HttpServletRequest httpRequest) {
        return records.setOwner(principal.userId(), principal.requireWorkspaceId(), companyId, request, httpRequest);
    }

    @PutMapping("/companies/{companyId}/off-limits")
    @RequireWorkspacePermission(WorkspaceAction.CLIENT_RECORD_MANAGE)
    public CompanyDetailResponse setOffLimits(@AuthenticationPrincipal AuthPrincipal principal,
                                              @PathVariable UUID companyId,
                                              @Valid @RequestBody SetOffLimitsRequest request,
                                              HttpServletRequest httpRequest) {
        return records.setOffLimits(principal.userId(), principal.requireWorkspaceId(), companyId, request,
                httpRequest);
    }

    @PutMapping("/companies/{companyId}/group")
    @RequireWorkspacePermission(WorkspaceAction.CLIENT_RECORD_MANAGE)
    public CompanyDetailResponse linkGroup(@AuthenticationPrincipal AuthPrincipal principal,
                                           @PathVariable UUID companyId, @Valid @RequestBody LinkGroupRequest request,
                                           HttpServletRequest httpRequest) {
        return records.linkGroup(principal.userId(), principal.requireWorkspaceId(), companyId, request, httpRequest);
    }

    @GetMapping("/companies/{companyId}/activity")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    public List<CompanyActivityResponse> activity(@AuthenticationPrincipal AuthPrincipal principal,
                                                  @PathVariable UUID companyId) {
        return directory.activity(principal.requireWorkspaceId(), companyId);
    }

    @PostMapping("/companies/{companyId}/people")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    @ResponseStatus(HttpStatus.CREATED)
    public CompanyPersonResponse addPerson(@AuthenticationPrincipal AuthPrincipal principal,
                                           @PathVariable UUID companyId,
                                           @Valid @RequestBody AddCompanyPersonRequest request,
                                           HttpServletRequest httpRequest) {
        return people.add(principal.userId(), principal.requireWorkspaceId(), companyId, request, httpRequest);
    }

    @PatchMapping("/companies/{companyId}/people/{personId}")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    public CompanyPersonResponse changeRole(@AuthenticationPrincipal AuthPrincipal principal,
                                            @PathVariable UUID companyId, @PathVariable UUID personId,
                                            @Valid @RequestBody ChangeDecisionRoleRequest request) {
        return people.changeRole(principal.requireWorkspaceId(), companyId, personId, request.decisionRole());
    }

    @DeleteMapping("/companies/{companyId}/people/{personId}")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removePerson(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID companyId,
                             @PathVariable UUID personId, HttpServletRequest httpRequest) {
        people.remove(principal.userId(), principal.requireWorkspaceId(), companyId, personId, httpRequest);
    }

    @PostMapping("/companies/{companyId}/placements")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    @ResponseStatus(HttpStatus.CREATED)
    public CompanyDetailResponse addPlacement(@AuthenticationPrincipal AuthPrincipal principal,
                                              @PathVariable UUID companyId,
                                              @Valid @RequestBody AddPlacementRequest request,
                                              HttpServletRequest httpRequest) {
        return placements.add(principal.userId(), principal.requireWorkspaceId(), companyId, request, httpRequest);
    }

    @PutMapping("/companies/{companyId}/placements/{placementId}")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    public CompanyDetailResponse editPlacement(@AuthenticationPrincipal AuthPrincipal principal,
                                               @PathVariable UUID companyId, @PathVariable UUID placementId,
                                               @Valid @RequestBody EditPlacementRequest request,
                                               HttpServletRequest httpRequest) {
        return placements.edit(principal.userId(), principal.requireWorkspaceId(), companyId, placementId, request,
                httpRequest);
    }

    @DeleteMapping("/companies/{companyId}/placements/{placementId}")
    @RequireWorkspacePermission(WorkspaceAction.CANDIDATE_POOL_MANAGE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removePlacement(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID companyId,
                                @PathVariable UUID placementId, HttpServletRequest httpRequest) {
        placements.remove(principal.userId(), principal.requireWorkspaceId(), companyId, placementId, httpRequest);
    }
}
