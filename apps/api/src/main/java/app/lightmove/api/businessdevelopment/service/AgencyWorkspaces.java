package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.core.tenant.WorkspaceMode;
import app.lightmove.api.workspace.service.WorkspaceLookup;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Whether this feature exists for a workspace. It says nothing about who in it may use it: that is the action's. */
@Component
@RequiredArgsConstructor
public class AgencyWorkspaces {

    private final WorkspaceLookup workspaces;

    public boolean isAgency(UUID workspaceId) {
        return workspaces.findById(workspaceId)
                .filter(workspace -> workspace.getMode() == WorkspaceMode.AGENCY).isPresent();
    }
}
