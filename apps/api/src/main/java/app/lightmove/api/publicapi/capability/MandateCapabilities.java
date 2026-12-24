package app.lightmove.api.publicapi.capability;

import static app.lightmove.api.core.capability.CapabilitySurface.MCP;
import static app.lightmove.api.core.capability.CapabilitySurface.PUBLIC_API;

import app.lightmove.api.core.capability.Capabilities;
import app.lightmove.api.core.capability.Capability;
import app.lightmove.api.core.capability.CapabilityCaller;
import app.lightmove.api.core.capability.CapabilityRisk;
import app.lightmove.api.core.security.apikey.ApiKeyScope;
import app.lightmove.api.core.security.rbac.ProjectAction;
import app.lightmove.api.publicapi.dto.PublicExclusions;
import app.lightmove.api.publicapi.dto.PublicHiringContext;
import app.lightmove.api.publicapi.dto.PublicPositionBrief;
import app.lightmove.api.publicapi.dto.PublicPositionPay;
import app.lightmove.api.universe.model.UniverseToolContext;
import app.lightmove.api.universe.service.MandateContextToolkit;
import app.lightmove.api.universe.service.UniverseToolListener;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.NamedInterface;

/**
 * What a search starts from: the brief, who is hiring, and the companies to leave out. Staff's alone
 * ({@code WORK_EXECUTE}, as the assistant's own reads of them are): a client seat reads neither the mandate's business
 * context nor the persona the firm keeps on it.
 */
@Capabilities
@RequiredArgsConstructor
@NamedInterface(name = "api", propagate = false)
public class MandateCapabilities {

    private final MandateContextToolkit mandates;

    @Capability(name = "projects.brief", scope = ApiKeyScope.PROJECTS_READ, action = ProjectAction.WORK_EXECUTE,
            risk = CapabilityRisk.READ, surfaces = {PUBLIC_API, MCP})
    public PublicPositionBrief brief(CapabilityCaller caller, UUID projectId) {
        UniverseToolContext context = UniverseToolContext.forCapability(caller, projectId);
        PublicPositionPay pay = caller.holds(ApiKeyScope.CANDIDATE_COMPENSATION_READ)
                ? PublicPositionPay.of(mandates.readPay(context, UniverseToolListener.NONE))
                : null;
        return PublicPositionBrief.of(mandates.readBrief(context, UniverseToolListener.NONE), pay);
    }

    @Capability(name = "projects.hiring_context", scope = ApiKeyScope.PROJECTS_READ,
            action = ProjectAction.WORK_EXECUTE, risk = CapabilityRisk.READ, surfaces = MCP)
    public PublicHiringContext hiringContext(CapabilityCaller caller, UUID projectId) {
        return PublicHiringContext.of(mandates.readHiringSide(UniverseToolContext.forCapability(caller, projectId),
                UniverseToolListener.NONE));
    }

    @Capability(name = "projects.exclusions", scope = ApiKeyScope.COMPANIES_READ, action = ProjectAction.WORK_EXECUTE,
            risk = CapabilityRisk.READ, surfaces = {PUBLIC_API, MCP})
    public PublicExclusions exclusions(CapabilityCaller caller, UUID projectId) {
        return PublicExclusions.of(mandates.readExclusions(UniverseToolContext.forCapability(caller, projectId),
                UniverseToolListener.NONE));
    }
}
