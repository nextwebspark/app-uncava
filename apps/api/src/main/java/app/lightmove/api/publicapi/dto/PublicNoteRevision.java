package app.lightmove.api.publicapi.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** A note's new words, as plain text, and its kind where that changes too. */
@Schema(name = "NoteRevision")
@JsonIgnoreProperties(ignoreUnknown = false)
public record PublicNoteRevision(
        @Schema(description = "The note's new text, replacing the old", requiredMode = Schema.RequiredMode.REQUIRED)
        @NotBlank(message = "Write the note")
        @Size(max = PublicNewNote.MAX_BODY, message = "A note is at most 10,000 characters")
        String body,
        @Schema(description = "What it records; kept when absent", nullable = true,
                allowableValues = {"general", "call", "meeting", "linkedin", "whatsapp"})
        @Pattern(regexp = "general|call|meeting|linkedin|whatsapp", message = "Not a kind of note this route sets")
        String kind
) {}
