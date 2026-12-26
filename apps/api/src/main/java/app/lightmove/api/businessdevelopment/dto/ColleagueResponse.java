package app.lightmove.api.businessdevelopment.dto;

import app.lightmove.api.core.security.model.User;
import java.util.UUID;

public record ColleagueResponse(UUID userId, String name, String avatarUrl) {

    public static ColleagueResponse of(User user) {
        return user == null ? null : new ColleagueResponse(user.getId(), user.getFullName(), user.getAvatarUrl());
    }
}
