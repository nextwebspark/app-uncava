package app.lightmove.api.project.model;

import org.springframework.modulith.NamedInterface;

/** What a new client record is made from: a universe company by its account id, or a name typed in. */
@NamedInterface(name = "api", propagate = false)
public record NewClientDetails(
        String apolloAccountId,
        String customName,
        String customDomain,
        String sector,
        String hqCountry
) {

    public boolean picksFromUniverse() {
        return apolloAccountId != null;
    }
}
