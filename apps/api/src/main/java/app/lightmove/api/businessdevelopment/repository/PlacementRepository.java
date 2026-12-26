package app.lightmove.api.businessdevelopment.repository;

import app.lightmove.api.businessdevelopment.model.Placement;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Every finder carries the workspace id: an unscoped lookup on tenant data must not exist. */
public interface PlacementRepository extends JpaRepository<Placement, UUID> {

    List<Placement> findByWorkspaceId(UUID workspaceId);

    List<Placement> findByWorkspaceIdAndCompanyIdOrderByStartDateDesc(UUID workspaceId, UUID companyId);

    List<Placement> findByWorkspaceIdAndSettingOffLimitsTrue(UUID workspaceId);

    List<Placement> findByWorkspaceIdAndCompanyIdAndSettingOffLimitsTrue(UUID workspaceId, UUID companyId);

    Optional<Placement> findByIdAndWorkspaceIdAndCompanyId(UUID id, UUID workspaceId, UUID companyId);

    Optional<Placement> findByWorkspaceIdAndProjectIdAndPersonId(UUID workspaceId, UUID projectId, UUID personId);
}
