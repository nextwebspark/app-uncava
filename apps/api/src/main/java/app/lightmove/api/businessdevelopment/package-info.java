/**
 * <b>Business development</b> (docs/business-development.md): an agency's Companies page — the people it knows at each
 * company, its placements there and what is off-limits for sourcing. The company record itself is {@code project}'s
 * client, the human {@code candidate}'s person. An in-house workspace reaches none of it.
 */
@ApplicationModule(allowedDependencies = {
        "candidate :: api",
        "project :: api",
        "workspace :: api"
})
package app.lightmove.api.businessdevelopment;

import org.springframework.modulith.ApplicationModule;
