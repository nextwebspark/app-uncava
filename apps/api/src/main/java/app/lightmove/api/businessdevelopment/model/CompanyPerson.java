package app.lightmove.api.businessdevelopment.model;

import app.lightmove.api.businessdevelopment.constant.DecisionRole;
import app.lightmove.api.core.persistence.model.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Someone who works at a company of the workspace's, and their part in its decisions. */
@Entity
@Table(name = "app_lm_company_person")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CompanyPerson extends BaseEntity {

    @Column(name = "workspace_id", nullable = false, updatable = false)
    private UUID workspaceId;

    @Column(name = "client_id", nullable = false, updatable = false)
    private UUID companyId;

    @Column(name = "person_id", nullable = false, updatable = false)
    private UUID personId;

    @Enumerated(EnumType.STRING)
    @Column(name = "decision_role", nullable = false, length = 16)
    private DecisionRole decisionRole;

    /** The placement that listed them, which takes them off again if it is removed; null once a colleague has said more. */
    @Column(name = "listed_by_placement_id")
    private UUID listedByPlacementId;

    @Column(name = "created_by", nullable = false, updatable = false)
    private UUID createdBy;

    public static CompanyPerson of(UUID workspaceId, UUID companyId, UUID personId, DecisionRole decisionRole,
                                   UUID createdBy) {
        CompanyPerson person = new CompanyPerson();
        person.workspaceId = workspaceId;
        person.companyId = companyId;
        person.personId = personId;
        person.decisionRole = decisionRole;
        person.createdBy = createdBy;
        return person;
    }

    public static CompanyPerson placedBy(Placement placement) {
        CompanyPerson person = of(placement.getWorkspaceId(), placement.getCompanyId(), placement.getPersonId(),
                DecisionRole.OTHER, placement.getCreatedBy());
        person.listedByPlacementId = placement.getId();
        return person;
    }

    public void playsPartOf(DecisionRole decisionRole) {
        this.decisionRole = decisionRole;
        this.listedByPlacementId = null;
    }
}
