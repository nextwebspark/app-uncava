package app.lightmove.api.universe.model;

import app.lightmove.api.common.persona.model.HiringCompanyProfile;
import app.lightmove.api.core.tenant.WorkspaceMode;
import app.lightmove.api.workspace.model.Firm;
import org.jspecify.annotations.Nullable;
import org.springframework.modulith.NamedInterface;

/**
 * Who a mandate is run by and for: the consultant's firm, and the company it hires for — the mandate's client at an
 * agency; in-house, the mandate's business unit once it has a persona of its own, with the firm as its
 * {@code parentFirm}, and otherwise the firm itself with no parent.
 */
@NamedInterface(name = "api", propagate = false)
public record HiringSide(Firm firm, HiringCompanyProfile hiringCompany, @Nullable HiringCompanyProfile parentFirm) {

    public boolean runByAgency() {
        return firm.mode() == WorkspaceMode.AGENCY;
    }

    /** The agency's own profile, never the client's: what a door says of whoever runs the search. */
    public HiringCompanyProfile firmProfile() {
        return firm.profile();
    }
}
