package app.lightmove.api.project.model;

import app.lightmove.api.project.constant.CompanyRelationship;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.modulith.NamedInterface;

/** What an agency says about a company: where they stand, who keeps the relationship, and which group it is part of. */
@NamedInterface(name = "api", propagate = false)
public record CompanyStanding(CompanyRelationship relationship, LocalDate clientSince, UUID ownerUserId,
                              String groupName) {}
