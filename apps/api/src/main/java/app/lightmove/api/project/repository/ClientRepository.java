package app.lightmove.api.project.repository;

import app.lightmove.api.project.model.Client;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Every finder carries the workspace id — an unscoped lookup on tenant data must not exist. */
public interface ClientRepository extends JpaRepository<Client, UUID> {

    List<Client> findByWorkspaceIdOrderByNameAsc(UUID workspaceId);

    List<Client> findByWorkspaceIdAndArchivedAtIsNullOrderByNameAsc(UUID workspaceId);

    /** Held to commit: an archive and a position opened under the record queue, so neither misses the other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Client c where c.id = :id and c.workspaceId = :workspaceId")
    Optional<Client> lockToArchive(UUID id, UUID workspaceId);

    /**
     * {@link #lockToArchive}'s other half. Exclusive too, since a position opened rewrites the record's relationship:
     * shared, two opened at once each waited on the other's lock to write it.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Client c where c.id = :id and c.workspaceId = :workspaceId")
    Optional<Client> lockToOpenPositionUnder(UUID id, UUID workspaceId);

    Optional<Client> findByIdAndWorkspaceId(UUID id, UUID workspaceId);

    Optional<Client> findByWorkspaceIdAndNameIgnoreCase(UUID workspaceId, String name);

    List<Client> findByWorkspaceIdAndGroupNameIgnoreCase(UUID workspaceId, String groupName);

    List<Client> findByWorkspaceIdAndCompanySourceAndCompanySourceId(UUID workspaceId, String companySource,
                                                                     String companySourceId);

    /** Nobody keeps a relationship at a firm they have left. */
    @Modifying
    @Query("""
            update Client c set c.ownerUserId = null
            where c.workspaceId = :workspaceId and c.ownerUserId = :userId""")
    void disownAllOf(UUID workspaceId, UUID userId);

    /**
     * Active clients whose last search ended before {@code cutoff}, nothing live since and nobody having said otherwise
     * in that time.
     */
    @Modifying
    @Query("""
            update Client c set c.relationship = app.lightmove.api.project.constant.CompanyRelationship.PAST_CLIENT,
                                c.relationshipSetAt = :now
            where c.workspaceId = :workspaceId
              and c.relationship = app.lightmove.api.project.constant.CompanyRelationship.ACTIVE_CLIENT
              and c.relationshipSetAt < :cutoff
              and not exists (select 1 from Project p where p.clientId = c.id
                              and ((p.archivedAt is null and p.stage not in (
                                        app.lightmove.api.project.constant.ProjectStage.DELIVERED,
                                        app.lightmove.api.project.constant.ProjectStage.CLOSED))
                                   or coalesce(p.archivedAt, p.updatedAt) >= :cutoff))""")
    int retireQuietClients(UUID workspaceId, Instant cutoff, Instant now);
}
