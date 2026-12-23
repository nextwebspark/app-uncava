@ApplicationModule(allowedDependencies = {
        "candidate :: api",
        "companyuniverse :: api",
        "customcolumn :: api",
        "outreach :: api",
        "pairing :: api",
        "project :: api",
        "task :: api",
        "triagecompany :: api"
})
package app.lightmove.api.publicapi;

import org.springframework.modulith.ApplicationModule;
