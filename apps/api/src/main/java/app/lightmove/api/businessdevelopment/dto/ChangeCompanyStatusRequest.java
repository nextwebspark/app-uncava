package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.project.constant.CompanyRelationship;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

/** Where a company stands, on its own. Without {@code clientSince} it keeps the date it has. */
public record ChangeCompanyStatusRequest(
        @NotNull(message = "Choose a status")
        CompanyRelationship relationship,

        /** Sent by Undo: a company made a prospect lost its date, and gets it back with the status it had. */
        LocalDate clientSince
) {
}
