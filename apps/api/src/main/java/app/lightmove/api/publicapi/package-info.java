@ApplicationModule(allowedDependencies = {
        "candidate :: api",
        "companyuniverse :: api",
        "customcolumn :: api",
        "pairing :: api",
        "project :: api",
        "task :: api",
        "triagecompany :: api"
})
package app.lightmove.api.publicapi;

import org.springframework.modulith.ApplicationModule;
