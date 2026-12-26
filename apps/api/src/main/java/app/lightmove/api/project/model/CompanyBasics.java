package app.lightmove.api.project.model;

import org.springframework.modulith.NamedInterface;

/**
 * A company's own facts as the agency's record holds them; a null one is left as it is and a blank one cleared. The
 * country and domain of a company picked from the universe are the universe's, so they are never written here.
 */
@NamedInterface(name = "api", propagate = false)
public record CompanyBasics(String name, String sector, String hqCity, String hqCountry, String domain) {}
