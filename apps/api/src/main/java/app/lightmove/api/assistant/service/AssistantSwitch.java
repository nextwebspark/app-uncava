package app.lightmove.api.assistant.service;

import app.lightmove.api.core.config.LightMoveProperties;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import org.springframework.stereotype.Component;

/**
 * The deployment's kill switch ({@code lightmove.assistant.enabled}), read at start: off, nothing the assistant
 * would do runs — no ask, and no card or change an earlier answer proposed — while chats and ratings still read.
 */
@Component
public class AssistantSwitch {

    private final boolean on;

    public AssistantSwitch(LightMoveProperties properties) {
        this.on = properties.assistant().enabled();
    }

    public void requireOn() {
        if (!on) {
            throw ApiException.of(ErrorCode.ASSISTANT_DISABLED);
        }
    }
}
