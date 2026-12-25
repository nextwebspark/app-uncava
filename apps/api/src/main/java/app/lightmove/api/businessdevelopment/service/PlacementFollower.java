package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.candidate.model.CandidateAdded;
import app.lightmove.api.candidate.model.CandidateStatusChanged;
import app.lightmove.api.project.model.Project;
import app.lightmove.api.project.service.ProjectLookup;
import java.util.UUID;
import java.util.function.Consumer;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * A candidate marked Placed is a placement at that position's company, and moved off Placed is none, in the
 * transaction that moves them. An in-house workspace places people in its own firm and keeps no such record.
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
        inAgency(added.workspaceId(), added.projectId(),
                position -> placements.fileFromPosition(position, added.personId(), added.addedBy()));
    }

    @EventListener(condition = "#changed.isPlacement() or #changed.undoesPlacement()")
    @Transactional(propagation = Propagation.MANDATORY)
    void onStatusChanged(CandidateStatusChanged changed) {
        inAgency(changed.workspaceId(), changed.projectId(), position -> {
            if (changed.isPlacement()) {
                placements.fileFromPosition(position, changed.personId(),
                        changed.changedBy() == null ? position.getCreatedBy() : changed.changedBy());
            } else {
                placements.withdrawFromPosition(position, changed.personId());
            }
        });
    }

    private void inAgency(UUID workspaceId, UUID projectId, Consumer<Project> then) {
        if (agencies.isAgency(workspaceId)) {
            projects.findById(projectId).ifPresent(then);
        }
    }
}
