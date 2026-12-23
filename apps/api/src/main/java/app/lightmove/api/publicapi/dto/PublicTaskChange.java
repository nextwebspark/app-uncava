package app.lightmove.api.publicapi.dto;

import app.lightmove.api.task.model.Task;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

/** What to change on a task: each field sent is changed, each one left out is kept. */
@Schema(name = "TaskChange")
@JsonIgnoreProperties(ignoreUnknown = false)
public record PublicTaskChange(
        @Schema(description = "What is to be done, on one line", nullable = true)
        @Size(max = Task.MAX_TITLE, message = "A title is at most 200 characters")
        @Pattern(regexp = Task.ONE_LINE, message = Task.ONE_LINE_ONLY)
        String title,
        @Schema(description = "call, email, meeting, follow_up or todo", nullable = true)
        @Pattern(regexp = "call|email|meeting|follow_up|todo",
                message = "The kind is call, email, meeting, follow_up or todo")
        String kind,
        @Schema(description = "Whose task it is now: a user id of someone on the position's team", nullable = true)
        UUID assigneeUserId,
        @Schema(description = "When it is now due", nullable = true)
        Instant dueAt,
        @Schema(description = "More about it; an empty one clears it", maxLength = Task.MAX_DETAIL, nullable = true)
        @Size(max = Task.MAX_DETAIL, message = "Keep the detail to 500 characters")
        String detail
) {

    @AssertTrue(message = "Name at least one thing to change")
    @Schema(hidden = true)
    public boolean isAChange() {
        return title != null || kind != null || assigneeUserId != null || dueAt != null || detail != null;
    }
}
