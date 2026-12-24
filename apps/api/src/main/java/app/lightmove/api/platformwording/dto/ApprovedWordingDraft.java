package app.lightmove.api.platformwording.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;

/** A draft as its approver read it: {@code updatedAt} is the save they saw, so a later one is not approved unseen. */
public record ApprovedWordingDraft(@NotBlank String key, @NotNull Instant updatedAt) {
}
