package app.lightmove.api.publicapi.capability;

import static app.lightmove.api.core.capability.CapabilitySurface.MCP;
import static app.lightmove.api.core.capability.CapabilitySurface.PUBLIC_API;

import app.lightmove.api.core.capability.Capabilities;
import app.lightmove.api.core.capability.Capability;
import app.lightmove.api.core.capability.CapabilityCaller;
import app.lightmove.api.core.capability.CapabilityRisk;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import app.lightmove.api.core.security.apikey.ApiKeyScope;
import app.lightmove.api.core.security.rbac.ProjectAction;
import app.lightmove.api.outreach.constant.MeetingVideo;
import app.lightmove.api.outreach.dto.BookMeetingRequest;
import app.lightmove.api.outreach.dto.MeetingCalendarResponse;
import app.lightmove.api.outreach.dto.PersonMeetingsResponse;
import app.lightmove.api.outreach.dto.RescheduleMeetingRequest;
import app.lightmove.api.outreach.service.MeetingService;
import app.lightmove.api.publicapi.dto.PublicBookedMeeting;
import app.lightmove.api.publicapi.dto.PublicMeeting;
import app.lightmove.api.publicapi.dto.PublicMeetingMove;
import app.lightmove.api.publicapi.dto.PublicMeetingSlots;
import app.lightmove.api.publicapi.dto.PublicMeetings;
import app.lightmove.api.publicapi.dto.PublicNewMeeting;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.modulith.NamedInterface;

/**
 * An executive's meetings, and Book a call, through the service the drawer uses: the caller's own mailbox, a free slot,
 * an address the executive holds. A booked call sends an invite to someone outside Uncava, so it is a person's to
 * make from their own calendar: a workspace key names the member with {@code Uncava-On-Behalf-Of}, or is refused.
 */
@Capabilities
@RequiredArgsConstructor
@NamedInterface(name = "api", propagate = false)
public class MeetingCapabilities {

    public static final String LIST = "meetings.list";
    public static final String SLOTS = "meetings.slots";
    public static final String BOOK = "meetings.book";
    public static final String RESCHEDULE = "meetings.reschedule";
    public static final String CANCEL = "meetings.cancel";

    private final MeetingService meetings;
    private final Clock clock;

    @Capability(name = LIST, scope = ApiKeyScope.MEETINGS_READ, action = ProjectAction.WORK_EXECUTE,
            risk = CapabilityRisk.READ, surfaces = {PUBLIC_API, MCP})
    public PublicMeetings list(CapabilityCaller caller, UUID projectId, UUID candidateId) {
        PersonMeetingsResponse found = meetings.ofCandidate(caller.actorUserId(), caller.workspaceId(), projectId,
                candidateId);
        return new PublicMeetings(found.upcoming().stream().map(PublicMeeting::of).toList(),
                found.past().stream().map(PublicMeeting::of).toList());
    }

    @Capability(name = SLOTS, scope = ApiKeyScope.MEETINGS_READ, action = ProjectAction.WORK_EXECUTE,
            risk = CapabilityRisk.READ, surfaces = {PUBLIC_API, MCP})
    public PublicMeetingSlots slots(CapabilityCaller caller, UUID projectId, UUID candidateId,
                                    @Nullable LocalDate from, int days) {
        caller.requirePerson();
        MeetingCalendarResponse calendar = meetings.calendar(caller.actorUserId(), caller.workspaceId(), projectId,
                candidateId, from, days, null);
        return new PublicMeetingSlots(calendar.timeZone(), calendar.from(), calendar.days(), calendar.latestDate(),
                FreeTimes.within(calendar.workingHours(), calendar.busy(), clock.instant()), calendar.minMinutes(),
                calendar.maxMinutes(), calendar.zoomOffered());
    }

    @Capability(name = BOOK, scope = ApiKeyScope.MEETINGS_WRITE, action = ProjectAction.WORK_EXECUTE,
            risk = CapabilityRisk.ADDITIVE, surfaces = {PUBLIC_API, MCP})
    public PublicBookedMeeting book(CapabilityCaller caller, UUID projectId, UUID candidateId, PublicNewMeeting meeting,
                                    @Nullable HttpServletRequest origin) {
        caller.requirePerson();
        String inviteAddress = meeting.inviteAddress() != null && !meeting.inviteAddress().isBlank()
                ? meeting.inviteAddress()
                : meetings.defaultInviteAddressOf(caller.workspaceId(), projectId, candidateId)
                        .orElseThrow(() -> ApiException.of(ErrorCode.OUTREACH_ADDRESS_NOT_ON_FILE));
        BookMeetingRequest request = new BookMeetingRequest(meeting.startsAt(), meeting.minutes(),
                MeetingVideo.valueOf(meeting.video().toUpperCase(Locale.ROOT)), inviteAddress, meeting.title());
        return new PublicBookedMeeting(meetings.book(caller.actorUserId(), caller.workspaceId(), projectId,
                candidateId, request, origin).meetingId());
    }

    @Capability(name = RESCHEDULE, scope = ApiKeyScope.MEETINGS_WRITE, action = ProjectAction.WORK_EXECUTE,
            risk = CapabilityRisk.UPDATE, surfaces = {PUBLIC_API, MCP})
    public void reschedule(CapabilityCaller caller, UUID projectId, UUID candidateId, UUID meetingId,
                           PublicMeetingMove move, @Nullable HttpServletRequest origin) {
        caller.requirePerson();
        meetings.reschedule(caller.actorUserId(), caller.workspaceId(), projectId, candidateId, meetingId,
                new RescheduleMeetingRequest(move.startsAt(), move.minutes()), origin);
    }

    @Capability(name = CANCEL, scope = ApiKeyScope.MEETINGS_WRITE, action = ProjectAction.WORK_EXECUTE,
            risk = CapabilityRisk.UPDATE, surfaces = {PUBLIC_API, MCP})
    public void cancel(CapabilityCaller caller, UUID projectId, UUID candidateId, UUID meetingId,
                       @Nullable HttpServletRequest origin) {
        caller.requirePerson();
        meetings.cancel(caller.actorUserId(), caller.workspaceId(), projectId, candidateId, meetingId, origin);
    }
}
