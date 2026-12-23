package app.lightmove.api.publicapi.capability;

import static app.lightmove.api.core.capability.CapabilitySurface.MCP;
import static app.lightmove.api.core.capability.CapabilitySurface.PUBLIC_API;

import app.lightmove.api.candidate.dto.PersonRecordResponse;
import app.lightmove.api.candidate.service.CandidatePoolService;
import app.lightmove.api.candidate.service.CandidateTagService;
import app.lightmove.api.core.capability.Capabilities;
import app.lightmove.api.core.capability.Capability;
import app.lightmove.api.core.capability.CapabilityCaller;
import app.lightmove.api.core.capability.CapabilityRisk;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.core.security.apikey.ApiKeyScope;
import app.lightmove.api.core.security.rbac.ProjectAction;
import app.lightmove.api.core.security.rbac.WorkspaceAccess;
import app.lightmove.api.core.security.rbac.WorkspaceAction;
import app.lightmove.api.publicapi.dto.PublicDoNotContact;
import app.lightmove.api.publicapi.dto.PublicPeopleAdded;
import app.lightmove.api.publicapi.dto.PublicPeopleToPosition;
import app.lightmove.api.publicapi.dto.PublicPersonOwner;
import app.lightmove.api.publicapi.dto.PublicPersonStanding;
import app.lightmove.api.publicapi.dto.PublicPersonTags;
import app.lightmove.api.publicapi.dto.PublicTag;
import app.lightmove.api.publicapi.dto.PublicTags;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.modulith.NamedInterface;

/**
 * The talent pool's tags, through the services the Candidates page uses: the workspace's people are worked under
 * {@code CANDIDATE_POOL_MANAGE}, a workspace action, so a workspace key names the member it acts for.
 */
@Capabilities
@RequiredArgsConstructor
@NamedInterface(name = "api", propagate = false)
public class PeopleCapabilities {

    public static final String TAGS_LIST = "people.tags.list";
    public static final String TAG = "people.tag";
    public static final String UNTAG = "people.untag";
    public static final String ASSIGN_OWNER = "people.assign_owner";
    public static final String MARK_DO_NOT_CONTACT = "people.mark_do_not_contact";
    public static final String ADD_TO_POSITION = "people.add_to_position";

    private final CandidateTagService tags;
    private final CandidatePoolService pool;
    private final WorkspaceAccess workspaceAccess;

    @Capability(name = TAGS_LIST, scope = ApiKeyScope.PEOPLE_READ,
            workspaceAction = WorkspaceAction.CANDIDATE_POOL_MANAGE, risk = CapabilityRisk.READ,
            surfaces = {PUBLIC_API, MCP})
    public PublicTags tags(CapabilityCaller caller) {
        return new PublicTags(tags.catalog(caller.workspaceId()).stream().map(PublicTag::of).toList());
    }

    @Capability(name = TAG, scope = ApiKeyScope.PEOPLE_WRITE, workspaceAction = WorkspaceAction.CANDIDATE_POOL_MANAGE,
            risk = CapabilityRisk.ADDITIVE, surfaces = {PUBLIC_API, MCP})
    public PublicPersonTags tag(CapabilityCaller caller, UUID personId, UUID tagId,
                                @Nullable HttpServletRequest origin) {
        return tagsOf(pool.tag(caller.actorUserId(), caller.workspaceId(), personId, tagId, origin));
    }

    @Capability(name = UNTAG, scope = ApiKeyScope.PEOPLE_WRITE,
            workspaceAction = WorkspaceAction.CANDIDATE_POOL_MANAGE, risk = CapabilityRisk.UPDATE,
            surfaces = {PUBLIC_API, MCP})
    public PublicPersonTags untag(CapabilityCaller caller, UUID personId, UUID tagId,
                                  @Nullable HttpServletRequest origin) {
        return tagsOf(pool.untag(caller.actorUserId(), caller.workspaceId(), personId, tagId, origin));
    }

    @Capability(name = ASSIGN_OWNER, scope = ApiKeyScope.PEOPLE_WRITE,
            workspaceAction = WorkspaceAction.CANDIDATE_POOL_MANAGE, risk = CapabilityRisk.UPDATE,
            surfaces = {PUBLIC_API, MCP})
    public PublicPersonStanding assignOwner(CapabilityCaller caller, UUID personId, PublicPersonOwner owner,
                                            @Nullable HttpServletRequest origin) {
        return PublicPersonStanding.of(pool.assignOwner(caller.actorUserId(), caller.workspaceId(), personId,
                owner.ownerUserId(), origin));
    }

    /**
     * Sets the mark only. Clearing it reopens contact, and may be refused while an objection is on file, so it stays
     * a person's act on the screen.
     */
    @Capability(name = MARK_DO_NOT_CONTACT, scope = ApiKeyScope.PEOPLE_WRITE,
            workspaceAction = WorkspaceAction.CANDIDATE_POOL_MANAGE, risk = CapabilityRisk.UPDATE,
            surfaces = {PUBLIC_API, MCP})
    public PublicPersonStanding markDoNotContact(CapabilityCaller caller, UUID personId, PublicDoNotContact mark,
                                                 @Nullable HttpServletRequest origin) {
        return PublicPersonStanding.of(pool.markDoNotContact(caller.actorUserId(), caller.workspaceId(), personId,
                true, mark.reason(), origin));
    }

    /**
     * Puts talent-pool people on a position, as the Candidates page does: it asks the position's work and the pool's
     * management both, so a workspace key names the member it acts for.
     */
    @Capability(name = ADD_TO_POSITION, scope = ApiKeyScope.PEOPLE_WRITE, alsoScopes = ApiKeyScope.CANDIDATES_WRITE,
            action = ProjectAction.WORK_EXECUTE, risk = CapabilityRisk.ADDITIVE, surfaces = {PUBLIC_API, MCP})
    public PublicPeopleAdded addToPosition(CapabilityCaller caller, UUID projectId, PublicPeopleToPosition people,
                                           @Nullable HttpServletRequest origin) {
        if (caller.actsForWorkspace()) {
            throw ApiException.of(ErrorCode.API_KEY_ON_BEHALF_OF_REQUIRED);
        }
        workspaceAccess.requireAction(caller.actorUserId(), caller.workspaceId(),
                WorkspaceAction.CANDIDATE_POOL_MANAGE);
        return PublicPeopleAdded.of(pool.mapToPosition(caller.actorUserId(), caller.workspaceId(), projectId,
                people.personIds(), origin));
    }

    private static PublicPersonTags tagsOf(PersonRecordResponse person) {
        return new PublicPersonTags(person.personId(), person.tagIds() == null ? List.of() : person.tagIds());
    }
}
