package app.lightmove.api.publicapi.controller;

import app.lightmove.api.core.security.apikey.ApiKeyPrincipal;
import app.lightmove.api.publicapi.capability.CapabilityCallers;
import app.lightmove.api.publicapi.capability.MeetingCapabilities;
import app.lightmove.api.publicapi.dto.PublicMeetingMove;
import app.lightmove.api.publicapi.dto.PublicMeetingSlots;
import app.lightmove.api.publicapi.dto.PublicMeetings;
import app.lightmove.api.publicapi.dto.PublicNewMeeting;
import app.lightmove.api.publicapi.dto.PublicProblem;
import app.lightmove.api.publicapi.service.PublicApiReadAudit;
import app.lightmove.api.publicapi.service.PublicIdempotency;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.headers.Header;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

/** An executive's meetings, and Book a call: thin over {@link MeetingCapabilities}, which holds every check. */
@RestController
@RequestMapping(path = "/api/v1/public/projects/{projectId}/candidates/{candidateId}/meetings",
        produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
@Tag(name = "Meetings", description = "Calls with a position's executives, booked from your own calendar")
@ApiResponse(responseCode = "400", description = "A field is missing or out of range (VALIDATION_FAILED), the address "
        + "is not on file for the executive (OUTREACH_ADDRESS_NOT_ON_FILE), the time cannot be booked "
        + "(MEETING_SLOT_INVALID), or a workspace key named no member to act for (API_KEY_ON_BEHALF_OF_REQUIRED)",
        content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = PublicProblem.class)))
@ApiResponse(responseCode = "401", description = "The key is missing, invalid, revoked or expired (API_KEY_INVALID)",
        content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = PublicProblem.class)))
@ApiResponse(responseCode = "403", description = "The key lacks the scope (API_KEY_SCOPE_MISSING), the workspace "
        + "does not allow changes through keys (EXTERNAL_WRITES_DISABLED), the caller may not work the position "
        + "(FORBIDDEN), or the call is on someone else's calendar (MEETING_NOT_YOURS)",
        content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = PublicProblem.class)))
@ApiResponse(responseCode = "404", description = "No such position, executive or meeting in the key's workspace "
        + "(NOT_FOUND)",
        content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = PublicProblem.class)))
@ApiResponse(responseCode = "409", description = "No mailbox is connected, or it needs reconnecting "
        + "(MAILBOX_UNAVAILABLE, MAILBOX_NOT_CONNECTED, MAILBOX_RECONNECT_NEEDED), nor is Zoom for a Zoom call "
        + "(ZOOM_UNAVAILABLE, ZOOM_NOT_CONNECTED, ZOOM_RECONNECT_NEEDED), the time is no longer free "
        + "(MEETING_SLOT_TAKEN), the executive is marked do not contact or their processing is restricted "
        + "(MEETING_DO_NOT_CONTACT, PERSON_PROCESSING_RESTRICTED), or the call was not booked in Uncava, has begun or "
        + "has left the calendar (MEETING_NOT_EDITABLE, MEETING_GONE)",
        content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = PublicProblem.class)))
@ApiResponse(responseCode = "429", description = "Too many requests (RATE_LIMITED); wait for Retry-After seconds",
        content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = PublicProblem.class)))
@ApiResponse(responseCode = "502", description = "The calendar could not be read or would not take the change "
        + "(MEETING_CALENDAR_UNAVAILABLE, MEETING_BOOK_FAILED, MEETING_BOOK_UNCONFIRMED, MEETING_UPDATE_FAILED). "
        + "After MEETING_BOOK_UNCONFIRMED the invite may have gone: check the calendar before booking again",
        content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = PublicProblem.class)))
public class PublicMeetingsController {

    private final MeetingCapabilities meetings;
    private final CapabilityCallers callers;
    private final PublicApiReadAudit audit;
    private final PublicIdempotency idempotency;

    @GetMapping
    @Operation(operationId = "listMeetings", summary = "List an executive's meetings",
            description = "Needs `meetings:read`. The meetings on the team's calendars with this executive: the coming "
                    + "ones soonest first, then the latest past ones. Never the attendees' addresses.")
    @ApiResponse(responseCode = "200", description = "The executive's meetings")
    public PublicMeetings list(@Parameter(hidden = true) @AuthenticationPrincipal ApiKeyPrincipal key,
                               @Parameter(description = "The position's id") @PathVariable UUID projectId,
                               @Parameter(description = "The executive's id within the position")
                               @PathVariable UUID candidateId,
                               HttpServletRequest request) {
        PublicMeetings found = meetings.list(callers.of(key, request), projectId, candidateId);
        audit.record(key, projectId, request, found.upcoming().size() + found.past().size());
        return found;
    }

    @GetMapping("/slots")
    @Operation(operationId = "findMeetingSlots", summary = "Find free times on your calendar",
            description = "Needs `meetings:read`. The free stretches inside your working hours, read from your own "
                    + "connected calendar, over 1 to 7 days. A workspace key names who it acts for with "
                    + "`Uncava-On-Behalf-Of`.")
    @ApiResponse(responseCode = "200", description = "The free times")
    @OnBehalfOfHeader
    public PublicMeetingSlots slots(@Parameter(hidden = true) @AuthenticationPrincipal ApiKeyPrincipal key,
                                    @Parameter(description = "The position's id") @PathVariable UUID projectId,
                                    @Parameter(description = "The executive's id within the position")
                                    @PathVariable UUID candidateId,
                                    @Parameter(description = "The first day, as YYYY-MM-DD; today when absent")
                                    @RequestParam(required = false) LocalDate from,
                                    @Parameter(description = "How many days, 1 to 7")
                                    @RequestParam(defaultValue = "7") int days,
                                    HttpServletRequest request) {
        PublicMeetingSlots found = meetings.slots(callers.of(key, request), projectId, candidateId, from, days);
        audit.record(key, projectId, request, found.free().size());
        return found;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(operationId = "bookMeeting", summary = "Book a call with an executive",
            description = "Needs `meetings:write`. Sends the invite from your own calendar to an address on file for "
                    + "the executive, as Book a call does, and moves them to Engaged. Send an `Idempotency-Key` so a "
                    + "retry sends no second invite. A workspace key names who it acts for with `Uncava-On-Behalf-Of`.")
    @ApiResponse(responseCode = "201", description = "The call as booked",
            headers = @Header(name = PublicWritesController.REPLAYED,
                    description = "true when answered from an earlier request's key"))
    @OnBehalfOfHeader
    public ResponseEntity<JsonNode> book(
            @Parameter(hidden = true) @AuthenticationPrincipal ApiKeyPrincipal key,
            @Parameter(description = "The position's id") @PathVariable UUID projectId,
            @Parameter(description = "The executive's id within the position") @PathVariable UUID candidateId,
            @Parameter(description = "1 to 255 printable characters naming this booking, such as a UUID")
            @RequestHeader(name = PublicWritesController.IDEMPOTENCY_KEY, required = false) String idempotencyKey,
            @RequestBody PublicNewMeeting meeting,
            HttpServletRequest request) {
        PublicIdempotency.Answer answer = idempotency.once(key.workspaceId(), key.keyId(), idempotencyKey,
                "POST " + request.getRequestURI(), meeting, HttpStatus.CREATED.value(),
                () -> meetings.book(callers.of(key, request), projectId, candidateId, meeting, request));
        return ResponseEntity.status(answer.status())
                .header(PublicWritesController.REPLAYED, String.valueOf(answer.replayed()))
                .body(answer.body());
    }

    @PutMapping(path = "/{meetingId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(operationId = "rescheduleMeeting", summary = "Move a booked call",
            description = "Needs `meetings:write`. Only a call booked in Uncava, on your own calendar; the executive "
                    + "receives the updated invite.")
    @ApiResponse(responseCode = "204", description = "The call was moved")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @OnBehalfOfHeader
    public void reschedule(@Parameter(hidden = true) @AuthenticationPrincipal ApiKeyPrincipal key,
                           @Parameter(description = "The position's id") @PathVariable UUID projectId,
                           @Parameter(description = "The executive's id within the position")
                           @PathVariable UUID candidateId,
                           @Parameter(description = "The meeting's id") @PathVariable UUID meetingId,
                           @RequestBody PublicMeetingMove move,
                           HttpServletRequest request) {
        meetings.reschedule(callers.of(key, request), projectId, candidateId, meetingId, move, request);
    }

    @DeleteMapping("/{meetingId}")
    @Operation(operationId = "cancelMeeting", summary = "Cancel a booked call",
            description = "Needs `meetings:write`. Only a call booked in Uncava, on your own calendar; the executive is "
                    + "told it is cancelled.")
    @ApiResponse(responseCode = "204", description = "The call was cancelled")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @OnBehalfOfHeader
    public void cancel(@Parameter(hidden = true) @AuthenticationPrincipal ApiKeyPrincipal key,
                       @Parameter(description = "The position's id") @PathVariable UUID projectId,
                       @Parameter(description = "The executive's id within the position") @PathVariable UUID candidateId,
                       @Parameter(description = "The meeting's id") @PathVariable UUID meetingId,
                       HttpServletRequest request) {
        meetings.cancel(callers.of(key, request), projectId, candidateId, meetingId, request);
    }
}
