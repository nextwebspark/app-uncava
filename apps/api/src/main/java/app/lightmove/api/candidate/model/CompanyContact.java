package app.lightmove.api.candidate.model;

import java.util.UUID;
import org.springframework.modulith.NamedInterface;

/** A workspace person as a company's page lists them: which contact channels are on file, never the values. */
@NamedInterface(name = "api", propagate = false)
public record CompanyContact(UUID personId, String fullName, String title, boolean doNotContact, boolean hasEmail,
                             boolean hasPhone) {}
