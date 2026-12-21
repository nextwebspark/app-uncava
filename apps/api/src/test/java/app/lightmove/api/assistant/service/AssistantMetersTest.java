package app.lightmove.api.assistant.service;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.assistant.constant.AnswerOutcome;
import app.lightmove.api.assistant.tool.TurnRecorder;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class AssistantMetersTest {

    private final SimpleMeterRegistry registry = new SimpleMeterRegistry();
    private final AssistantMeters meters = new AssistantMeters(registry);

    @Test
    @DisplayName("an answer is timed and its tokens counted under its playbook and how it ended")
    void recordsAnAnswer() {
        TurnRecorder recorder = new TurnRecorder(step -> { });
        recorder.usedSkill("find-companies");
        recorder.spent("gemini", 9_000, 300);
        recorder.contextSent(4_000, null);
        recorder.contextSent(5_000, 2_048L);
        recorder.roundTook(800, 0);
        recorder.roundTook(900, 0);
        recorder.endedAs(AnswerOutcome.ANSWERED);

        meters.record(recorder, 4_200);

        assertThat(registry.get(AssistantMeters.ANSWERS).tags("playbook", "find-companies", "outcome", "answered")
                .timer().totalTime(TimeUnit.MILLISECONDS)).isEqualTo(4_200);
        assertThat(registry.get(AssistantMeters.ROUNDS).tag("playbook", "find-companies").summary().totalAmount())
                .isEqualTo(2);
        assertThat(registry.get(AssistantMeters.CONTEXT_TOKENS).tags("playbook", "find-companies", "measure", "first")
                .summary().totalAmount()).isEqualTo(4_000);
        assertThat(registry.get(AssistantMeters.CONTEXT_TOKENS).tags("playbook", "find-companies", "measure", "peak")
                .summary().totalAmount()).isEqualTo(5_000);
        assertThat(registry.get(AssistantMeters.TOKENS).tags("playbook", "find-companies", "kind", "cached")
                .counter().count()).isEqualTo(2_048);
        assertThat(registry.get(AssistantMeters.TOKENS).tags("playbook", "find-companies", "kind", "input")
                .counter().count()).isEqualTo(9_000);
    }

    @Test
    @DisplayName("an ask that threw before any round reads as failed, under no playbook, with no rounds")
    void recordsAFailureBeforeAnyRound() {
        meters.record(new TurnRecorder(step -> { }), 120);

        assertThat(registry.get(AssistantMeters.ANSWERS).tags("playbook", "none", "outcome", "failed")
                .timer().count()).isEqualTo(1);
        assertThat(registry.find(AssistantMeters.ROUNDS).summary()).isNull();
        assertThat(registry.find(AssistantMeters.CONTEXT_TOKENS).summary()).isNull();
    }

    @Test
    @DisplayName("an ask that loaded several playbooks is tagged multi, so the tag never multiplies by combination")
    void tagsSeveralPlaybooksAsMulti() {
        assertThat(AssistantMeters.playbookOf(List.of("rank-companies", "find-companies", "rank-companies")))
                .isEqualTo("multi");
        assertThat(AssistantMeters.playbookOf(List.of("rank-companies", "rank-companies"))).isEqualTo("rank-companies");
    }

    @Test
    @DisplayName("the first round's prompt is the chat alone: a first round that reported none stays null")
    void keepsTheFirstRoundsSilence() {
        TurnRecorder recorder = new TurnRecorder(step -> { });
        recorder.contextSent(null, null);
        recorder.contextSent(12_000, 1_000L);

        assertThat(recorder.contextTokens().first()).isNull();
        assertThat(recorder.contextTokens().peak()).isEqualTo(12_000);
        assertThat(recorder.contextTokens().cached()).isEqualTo(1_000);
    }
}
