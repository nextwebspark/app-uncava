package app.lightmove.api.assistant.tool;

import app.lightmove.api.universe.model.ReadableMandateBrief;
import app.lightmove.api.universe.service.MandateContextToolkit;
import app.lightmove.api.universe.service.UniverseToolListener;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.chat.model.ToolContext;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.stereotype.Component;

/** Tells the model which position the mandate is hiring for. */
@Component
@RequiredArgsConstructor
public class MandateTools {

    private static final int MAX_RESPONSIBILITIES = 10;
    private static final int MAX_NARRATIVE = 600;

    private final MandateContextToolkit mandates;

    @Tool(description = """
            Read the position this mandate is hiring for: title, seniority, department, location, \
            responsibilities and why the search exists. The same brief is already in your \
            instructions, so call it only when the consultant says the brief changed during this chat.""")
    public MandateBrief readMandateBrief(ToolContext toolContext) {
        AssistantToolContext context = AssistantToolContext.from(toolContext);
        return summarise(mandates.readBrief(context.universe(), context.recorder()));
    }

    /** The same summary the tool returns, for the system prompt; records no step. */
    public MandateBrief briefOf(AssistantToolContext context) {
        return summarise(mandates.readBrief(context.universe(), UniverseToolListener.NONE));
    }

    private static MandateBrief summarise(ReadableMandateBrief brief) {
        return new MandateBrief(
                brief.roleTitle(),
                brief.seniority() == null ? null : brief.seniority().name(),
                brief.department(),
                brief.locationCity(),
                brief.locationCountry(),
                brief.responsibilities().stream().limit(MAX_RESPONSIBILITIES).toList(),
                truncate(brief.narrative()),
                brief.mandateReason() == null ? null : brief.mandateReason().name(),
                brief.businessDriver(),
                brief.strategicPriorities());
    }

    private static String truncate(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        String flattened = text.replaceAll("\\s+", " ").strip();
        return flattened.length() <= MAX_NARRATIVE ? flattened : flattened.substring(0, MAX_NARRATIVE) + "…";
    }
}
