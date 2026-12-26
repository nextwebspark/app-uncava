package app.lightmove.api.businessdevelopment.model;

import app.lightmove.api.core.persistence.model.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Someone the agency placed at a company. One a position filed names it; an earlier one was typed in. An erasure takes
 * the person off the row and leaves the rest: the role and the dates are the company's history.
 */
@Entity
@Table(name = "app_lm_placement")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Placement extends BaseEntity {

    public static final int DEFAULT_GUARANTEE_MONTHS = 12;

    private static final int OFF_LIMITS_MONTHS = 12;

    @Column(name = "workspace_id", nullable = false, updatable = false)
    private UUID workspaceId;

    @Column(name = "client_id", nullable = false, updatable = false)
    private UUID companyId;

    @Column(name = "person_id")
    private UUID personId;

    @Column(name = "project_id", updatable = false)
    private UUID projectId;

    @Column(name = "role_title", nullable = false, length = 160)
    private String roleTitle;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "guarantee_months", nullable = false)
    private short guaranteeMonths;

    /** Whether it makes the company off-limits through {@link #offLimitsUntil}; a term set by hand since ends that. */
    @Column(name = "sets_off_limits", nullable = false)
    private boolean settingOffLimits;

    @Column(name = "created_by", nullable = false, updatable = false)
    private UUID createdBy;

    public static Placement of(UUID workspaceId, UUID companyId, UUID personId, UUID projectId, PlacementTerms terms,
                               UUID createdBy) {
        Placement placement = new Placement();
        placement.workspaceId = workspaceId;
        placement.companyId = companyId;
        placement.personId = personId;
        placement.projectId = projectId;
        placement.createdBy = createdBy;
        placement.agree(terms);
        return placement;
    }

    public void agree(PlacementTerms terms) {
        this.roleTitle = terms.roleTitle().trim();
        this.startDate = terms.startDate();
        this.guaranteeMonths = (short) terms.guaranteeMonths();
    }

    public void setOffLimits(boolean settingOffLimits) {
        this.settingOffLimits = settingOffLimits;
    }

    public LocalDate offLimitsUntil() {
        return startDate.plusMonths(OFF_LIMITS_MONTHS);
    }

    public LocalDate guaranteeUntil() {
        return startDate.plusMonths(guaranteeMonths);
    }
}
