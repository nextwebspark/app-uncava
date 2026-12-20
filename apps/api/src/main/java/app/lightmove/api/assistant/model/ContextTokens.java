package app.lightmove.api.assistant.model;

/**
 * How much context one answer's rounds sent: the first round's prompt (the chat before any tool ran), the largest
 * round's, and the prompt tokens the provider served from its cache, summed. Each null where no round reported it,
 * {@code first} also where the first round reported none: a later round's prompt holds tool results, not the chat.
 */
public record ContextTokens(Integer first, Integer peak, Integer cached) {

    public static final ContextTokens NONE = new ContextTokens(null, null, null);

    public ContextTokens plus(boolean firstRound, Integer promptTokens, Long cachedTokens) {
        return new ContextTokens(firstRound ? promptTokens : first, larger(peak, promptTokens),
                summed(cached, cachedTokens));
    }

    private static Integer summed(Integer cached, Long cachedTokens) {
        if (cachedTokens == null) {
            return cached;
        }
        long total = (cached == null ? 0L : cached) + Math.max(0L, cachedTokens);
        return (int) Math.min(Integer.MAX_VALUE, total);
    }

    private static Integer larger(Integer peak, Integer promptTokens) {
        if (promptTokens == null) {
            return peak;
        }
        return peak == null ? promptTokens : Math.max(peak, promptTokens);
    }
}
