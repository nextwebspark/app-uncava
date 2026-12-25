package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.businessdevelopment.constant.DecisionRole;
import app.lightmove.api.core.email.service.EmailAddressNormaliser;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * Someone at the company, typed in. {@code existingPersonId} answers the possible-duplicate question with "that is
 * them", {@code addAsNewPerson} with "that is somebody else".
 */
public record AddCompanyPersonRequest(
        @NotBlank(message = "A name is required")
        @Size(max = 200, message = "A name must be 200 characters or fewer")
        String fullName,

        @Size(max = 200, message = "That job title is too long")
        String title,

        @NotNull(message = "Choose their part in the decision")
        DecisionRole decisionRole,

        @JsonDeserialize(converter = EmailAddressNormaliser.class)
        @Email(message = "That doesn't look like a valid email")
        @Size(max = 320)
        String email,

        @Size(max = 50, message = "That phone number is too long")
        String phone,

        UUID existingPersonId,

        Boolean addAsNewPerson
) {

    public boolean isSomebodyElse() {
        return Boolean.TRUE.equals(addAsNewPerson);
    }
}
