package app.lightmove.api.publicapi.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

/** A call booked: the invite has gone to the executive. */
@Schema(name = "BookedMeeting")
public record PublicBookedMeeting(@Schema(description = "The meeting's id") UUID meetingId) {}
