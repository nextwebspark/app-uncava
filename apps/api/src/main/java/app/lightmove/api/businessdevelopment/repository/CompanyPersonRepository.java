package app.lightmove.api.businessdevelopment.repository;

import app.lightmove.api.businessdevelopment.model.CompanyPerson;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Every finder carries the workspace id: an unscoped lookup on tenant data must not exist. */
public interface CompanyPersonRepository extends JpaRepository<CompanyPerson, UUID> {

    List<CompanyPerson> findByWorkspaceIdOrderByCreatedAtAsc(UUID workspaceId);

    List<CompanyPerson> findByWorkspaceIdAndCompanyId(UUID workspaceId, UUID companyId);

    Optional<CompanyPerson> findByWorkspaceIdAndCompanyIdAndPersonId(UUID workspaceId, UUID companyId, UUID personId);
}
