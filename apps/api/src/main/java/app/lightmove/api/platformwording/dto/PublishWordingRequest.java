package app.lightmove.api.platformwording.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** The drafts approved, what they change and why. Any draft not named here stays a draft. */
public record PublishWordingRequest(
        @NotBlank @Size(max = 500) String note,
        @NotEmpty @Size(max = 5000) List<@NotNull @Valid ApprovedWordingDraft> drafts
) {
}
