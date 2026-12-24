/**
 * <b>Universe toolkit</b> — the reads behind the assistant's tools and MCP's: the company universe, the mandate's
 * brief, hiring side, exclusions and companies, and its mapped executives. Each operation takes a
 * {@code UniverseToolContext} its door built after authorising the position — even one that reads nothing of it, so
 * every door calls every operation the same way and none can skip the authorisation — reports through an optional
 * {@code UniverseToolListener} and answers plain records. It composes and owns nothing, and imports neither door.
 */
@ApplicationModule(allowedDependencies = {
        "candidate :: api",
        "companyuniverse :: api",
        "enrichment :: api",
        "position :: api",
        "project :: api",
        "strategy :: api",
        "triagecompany :: api",
        "workspace :: api"
})
package app.lightmove.api.universe;

import org.springframework.modulith.ApplicationModule;
