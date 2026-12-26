package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.candidate.model.CandidateAdded;
import app.lightmove.api.candidate.model.CandidateStatusChanged;
import app.lightmove.api.candidate.model.CandidateUnmapped;
import app.lightmove.api.project.service.ProjectLookup;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * A candidate marked Placed is a placement at that position's company; moved off Placed, or off the position, none, in the
 * transaction that moves them. An in-house workspace places people in its own firm and files none, but one it filed as an
 * agency is still taken back.
 */
@Component
@RequiredArgsConstructor
class PlacementFollower {

    private final PlacementService placements;
    private final ProjectLookup projects;
    private final AgencyWorkspaces agencies;

    @EventListener(condition = "#added.placed()")
    @Transactional(propagation = Propagation.MANDATORY)
    void onAdded(CandidateAdded added) {
        file(added.workspaceId(), added.projectId(), added.personId(), added.addedBy());
    }

    @EventListener(condition = "#changed.isPlacement() or #changed.undoesPlacement()")
    @Transactional(propagation = Propagation.MANDATORY)
    void onStatusChanged(CandidateStatusChanged changed) {
        if (changed.isPlacement()) {
            file(changed.workspaceId(), changed.projectId(), changed.personId(), changed.changedBy());
        } else {
            placements.withdrawFromPosition(changed.workspaceId(), changed.projectId(), changed.personId());
        }
    }

    @EventListener
    @Transactional(propagation = Propagation.MANDATORY)
    void onUnmapped(CandidateUnmapped unmapped) {
        placements.withdrawFromPosition(unmapped.workspaceId(), unmapped.projectId(), unmapped.personId());
    }

    /** {@code placedBy} is null for a change nobody made by hand, which the position's own creator then answers for. */
    private void file(UUID workspaceId, UUID projectId, UUID personId, UUID placedBy) {
        if (agencies.isAgency(workspaceId)) {
            projects.findById(projectId).ifPresent(position -> placements.fileFromPosition(position, personId,
                    placedBy == null ? position.getCreatedBy() : placedBy));
        }
    }
}
