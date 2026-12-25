package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.candidate.model.SubjectAccessContribution;
import app.lightmove.api.candidate.model.SubjectAccessSection;
import app.lightmove.api.candidate.model.SubjectAccessSubject;
import app.lightmove.api.candidate.service.SubjectAccessContributor;
import app.lightmove.api.core.export.service.RowSnapshotReader;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** A subject access export's companies: where the team lists the person, their part there, and where it placed them. */
@Component
@RequiredArgsConstructor
class SubjectAccessCompanies implements SubjectAccessContributor {

    private static final Set<String> LISTING_INTERNAL = Set.of("workspace_id", "client_id", "version",
            "listed_by_placement_id");
    private static final Set<String> PLACEMENT_INTERNAL = Set.of("workspace_id", "client_id", "version",
            "sets_off_limits");

    private final RowSnapshotReader rows;

    @Override
    public Set<String> tables() {
        return Set.of("app_lm_company_person", "app_lm_placement");
    }

    @Override
    public SubjectAccessContribution contributionOf(SubjectAccessSubject subject) {
        return new SubjectAccessContribution(List.of(
                new SubjectAccessSection("companies", "Companies we list you at", rows.rowsOf("""
                        SELECT listed.*, company.name AS company_name FROM app_lm_company_person listed
                        JOIN app_lm_client company ON company.id = listed.client_id
                        WHERE listed.workspace_id = :workspaceId AND listed.person_id = :personId
                        ORDER BY listed.created_at, listed.id""", subject.parameters(), LISTING_INTERNAL)),
                new SubjectAccessSection("placements", "Roles we placed you in", rows.rowsOf("""
                        SELECT placement.*, company.name AS company_name FROM app_lm_placement placement
                        JOIN app_lm_client company ON company.id = placement.client_id
                        WHERE placement.workspace_id = :workspaceId AND placement.person_id = :personId
                        ORDER BY placement.start_date, placement.id""", subject.parameters(), PLACEMENT_INTERNAL))),
                Set.of());
    }
}
