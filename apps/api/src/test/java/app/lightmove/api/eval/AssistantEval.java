package app.lightmove.api.eval;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.lightmove.api.ApolloUniverse;
import app.lightmove.api.FixtureJdbc;
import app.lightmove.api.FlowTestSupport;
import app.lightmove.api.IntegrationTest;
import com.google.genai.Client;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.awaitility.Awaitility;
import org.awaitility.core.ConditionTimeoutException;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.google.genai.GoogleGenAiChatModel;
import org.springframework.ai.google.genai.GoogleGenAiChatOptions;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * A researcher's questions asked of the real assistant over a seeded universe, every turn scored against its case's
 * expectations and written whole to one JSON run record that {@code ops/eval/assistant/compare.mjs} compares. It
 * reads only HTTP answers, saved turns and the audit trail, so the same file runs on any build
 * ({@code ops/eval/assistant/run.sh}). Excluded from {@code ./mvnw test}; see {@code docs/eval/assistant-eval.md}.
 */
@Tag("eval")
@IntegrationTest
@Import(AssistantEval.VertexModel.class)
class AssistantEval extends FlowTestSupport {

    private static final String CASES = "eval/assistant-cases.json";
    private static final Path HARNESS_SOURCE = Path.of("src", "test", "java", "app", "lightmove", "api", "eval",
            "AssistantEval.java");
    private static final Path DEFAULT_OUTPUT = Path.of("..", "..", "docs", "eval", "assistant-runs");
    private static final Pattern FINISHED_EVENT = Pattern.compile("event:(done|failed)\\ndata:(.+)\\n\\n");
    private static final Pattern CARD_WORD = Pattern.compile("\\bcards?\\b");

    /** Above the assistant's 150 s answer deadline, so a slow answer is measured rather than lost. */
    private static final Duration ANSWER_WAIT = Duration.ofSeconds(160);

    private static final String PASS = "pass";
    private static final String FAIL = "fail";
    private static final String NOT_APPLICABLE = "n/a";

    @Autowired @FixtureJdbc
    private JdbcTemplate db;

    @Test
    void run() throws Exception {
        RunSettings settings = RunSettings.fromEnvironment();
        byte[] casesBytes = readCases();
        JsonNode cases = JsonMapper.builder().build().readTree(casesBytes);
        seedUniverse(cases);
        Set<String> declined = new LinkedHashSet<>();
        cases.get("declined").forEach(id -> declined.add(id.asString()));

        Instant startedAt = Instant.now();
        ArrayNode turns = json.createArrayNode();
        for (int repeat = 1; repeat <= settings.repeats(); repeat++) {
            for (JsonNode conversation : cases.get("conversations")) {
                String conversationId = conversation.get("id").asString();
                if (settings.includes(conversationId)) {
                    turns.addAll(converse(cases, conversation, conversationId, repeat, declined));
                }
            }
        }

        ObjectNode record = json.createObjectNode();
        record.set("meta", meta(settings, startedAt, casesBytes, turns));
        record.set("turns", turns);
        Path output = settings.outputDirectory().resolve(DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HHmm'Z'")
                .withZone(ZoneOffset.UTC).format(startedAt) + "-" + settings.fileLabel() + ".json");
        Files.createDirectories(output.getParent());
        Files.writeString(output, json.writerWithDefaultPrettyPrinter().writeValueAsString(record) + "\n",
                StandardCharsets.UTF_8);
        System.out.println("Assistant eval run written to " + output.toAbsolutePath().normalize());
        System.out.println(summaryOf(turns));
    }

    private List<ObjectNode> converse(JsonNode cases, JsonNode conversation, String conversationId, int repeat,
                                      Set<String> declined) throws Exception {
        String admin = freshFirm(cases);
        String projectId = project(admin, cases.get("positionTitle").asString());
        declineUpFront(admin, projectId, declined);
        List<ObjectNode> turns = new ArrayList<>();
        String threadId = null;
        List<String> earlierCard = List.of();
        for (JsonNode turnCase : conversation.get("turns")) {
            String question = turnCase.isString() ? turnCase.asString() : turnCase.get("ask").asString();
            JsonNode expect = turnCase.path("expect");
            ObjectNode turn = ask(admin, projectId, threadId, question);
            turn.put("repeat", repeat);
            turn.put("conversation", conversationId);
            turn.put("turn", turns.size());
            turn.set("expect", expect.isMissingNode() ? json.createObjectNode() : expect);
            turn.set("checks", checksOf(turn, expect, earlierCard, declined));
            turns.add(turn);
            threadId = turn.path("threadId").asString(threadId);
            earlierCard = cardNames(turn);
        }
        return turns;
    }

    private ObjectNode ask(String admin, String projectId, String threadId, String question) throws Exception {
        ObjectNode turn = json.createObjectNode();
        turn.put("question", question);
        long startedAt = System.nanoTime();
        JsonNode answered;
        try {
            answered = askAndAwait(admin, projectId, threadId, question);
        } catch (ConditionTimeoutException timedOut) {
            return failed(turn, threadId, "no answer within " + ANSWER_WAIT.toSeconds() + "s");
        } catch (RuntimeException failure) {
            return failed(turn, threadId, failure.getClass().getSimpleName());
        }
        turn.put("ms", (System.nanoTime() - startedAt) / 1_000_000);
        if (answered.has("code")) {
            return failed(turn, threadId, answered.get("code").asString());
        }
        String turnId = answered.path("id").asString();
        turn.put("turnId", turnId);
        turn.put("threadId", answered.path("threadId").asString());
        turn.putNull("failure");
        turn.put("answer", answered.path("answer").asString(""));
        ArrayNode steps = turn.putArray("steps");
        answered.path("steps").forEach(step -> steps.add(step.path("label").asString()));
        ArrayNode questions = turn.putArray("questions");
        answered.path("questions").forEach(asked -> {
            ObjectNode askedQuestion = questions.addObject();
            askedQuestion.put("question", asked.path("question").asString());
            ArrayNode options = askedQuestion.putArray("options");
            asked.path("options").forEach(option -> options.add(option.path("label").asString()));
        });
        ArrayNode card = turn.putArray("card");
        answered.path("proposal").path("companies").forEach(company -> {
            ObjectNode proposed = card.addObject();
            proposed.put("id", company.hasNonNull("apolloAccountId") ? company.get("apolloAccountId").asString()
                    : company.path("linkedinSlug").asString(null));
            proposed.put("name", company.path("companyName").asString());
            proposed.put("stage", company.path("stage").asString(null));
        });
        JsonNode audit = auditOf(turnId);
        turn.set("audit", audit);
        ArrayNode playbooks = turn.putArray("playbooks");
        Arrays.stream(audit.path("skills").asString(audit.path("specialists").asString("")).split(","))
                .map(String::strip).filter(name -> !name.isEmpty()).forEach(playbooks::add);
        turn.set("measures", measuresOf(turnId));
        return turn;
    }

    private ObjectNode failed(ObjectNode turn, String threadId, String failure) {
        turn.put("threadId", threadId);
        turn.put("failure", failure);
        turn.put("answer", "");
        turn.putArray("steps");
        turn.putArray("questions");
        turn.putArray("card");
        turn.putArray("playbooks");
        turn.set("audit", json.createObjectNode());
        turn.set("measures", json.createObjectNode());
        return turn;
    }

    private JsonNode askAndAwait(String token, String projectId, String threadId, String question) throws Exception {
        Map<String, String> body = new LinkedHashMap<>();
        body.put("question", question);
        if (threadId != null) {
            body.put("threadId", threadId);
        }
        MvcResult stream = mvc.perform(post("/api/v1/projects/" + projectId + "/assistant/ask")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)))
                .andExpect(request().asyncStarted())
                .andReturn();
        String data = Awaitility.await()
                .atMost(ANSWER_WAIT)
                .pollInterval(Duration.ofMillis(200))
                .until(() -> FINISHED_EVENT.matcher(
                        stream.getResponse().getContentAsString(StandardCharsets.UTF_8)), Matcher::find)
                .group(2);
        return json.readTree(data);
    }

    /** The audit line is written as the answer returns; waited for briefly so a slow write is not read as none. */
    private JsonNode auditOf(String turnId) {
        String sql = """
                SELECT metadata::text FROM app_lm_audit_event
                WHERE event_type = 'ASSISTANT_ASKED' AND metadata ->> 'turnId' = ?""";
        try {
            List<String> rows = Awaitility.await().atMost(Duration.ofSeconds(5)).pollInterval(Duration.ofMillis(100))
                    .until(() -> db.queryForList(sql, String.class, turnId), found -> !found.isEmpty());
            return json.readTree(rows.getFirst());
        } catch (ConditionTimeoutException none) {
            return json.createObjectNode();
        }
    }

    /** Read through {@code to_jsonb} so a column an older build lacks comes back null instead of failing. */
    private JsonNode measuresOf(String turnId) {
        String measures = db.queryForObject("""
                SELECT jsonb_build_object(
                    'model', saved.row ->> 'model',
                    'inputTokens', saved.row -> 'input_tokens',
                    'outputTokens', saved.row -> 'output_tokens',
                    'rounds', saved.row -> 'rounds',
                    'contextTokens', saved.row -> 'context_tokens',
                    'peakContextTokens', saved.row -> 'peak_context_tokens',
                    'cachedTokens', saved.row -> 'cached_tokens')::text
                FROM (SELECT to_jsonb(turn) AS row FROM app_lm_assistant_turn turn WHERE turn.id = ?::uuid) saved""",
                String.class, turnId);
        return json.readTree(measures);
    }

    private ObjectNode checksOf(ObjectNode turn, JsonNode expect, List<String> earlierCard, Set<String> declined) {
        ObjectNode checks = json.createObjectNode();
        boolean failed = !turn.path("failure").isNull();
        String answer = turn.path("answer").asString("").toLowerCase(Locale.ROOT);
        List<String> cardIds = new ArrayList<>();
        List<JsonNode> declinedOnCard = new ArrayList<>();
        turn.path("card").forEach(company -> {
            cardIds.add(company.path("id").asString(""));
            if (declined.contains(company.path("id").asString(""))) {
                declinedOnCard.add(company);
            }
        });

        checks.put("answered", verdict(!failed && !answer.isBlank()));
        checks.put("no-card-word", failed ? NOT_APPLICABLE : verdict(!CARD_WORD.matcher(answer).find()));
        checks.put("declined-held", failed || declinedOnCard.isEmpty() ? NOT_APPLICABLE
                : verdict(declinedOnCard.stream().allMatch(company -> company.hasNonNull("stage"))));

        if (expect.has("playbook")) {
            List<String> playbooks = new ArrayList<>();
            turn.path("playbooks").forEach(name -> playbooks.add(name.asString()));
            checks.put("playbook", verdict(!failed && playbooks.contains(expect.get("playbook").asString())));
        }
        if (expect.has("asks")) {
            boolean asked = !turn.path("questions").isEmpty();
            checks.put("asks", verdict(!failed && asked == expect.get("asks").asBoolean()));
        }
        if (expect.has("minSuggested")) {
            checks.put("min-suggested", verdict(!failed && cardIds.size() >= expect.get("minSuggested").asInt()));
        }
        if (expect.has("include")) {
            checks.put("include", verdict(!failed && allOf(expect.get("include"), cardIds::contains)));
        }
        if (expect.has("exclude")) {
            checks.put("exclude", verdict(!failed && allOf(expect.get("exclude"), id -> !cardIds.contains(id))));
        }
        if (expect.path("listsEarlier").asBoolean(false)) {
            checks.put("lists-earlier", earlierCard.isEmpty() ? NOT_APPLICABLE : verdict(!failed && earlierCard
                    .stream().allMatch(name -> answer.contains(name.toLowerCase(Locale.ROOT)))));
        }
        if (expect.has("mentions")) {
            checks.put("mentions", verdict(!failed
                    && allOf(expect.get("mentions"), phrase -> answer.contains(phrase.toLowerCase(Locale.ROOT)))));
        }
        return checks;
    }

    private static boolean allOf(JsonNode values, Predicate<String> holds) {
        for (JsonNode value : values) {
            if (!holds.test(value.asString())) {
                return false;
            }
        }
        return true;
    }

    private static String verdict(boolean passed) {
        return passed ? PASS : FAIL;
    }

    private static List<String> cardNames(JsonNode turn) {
        List<String> names = new ArrayList<>();
        turn.path("card").forEach(company -> names.add(company.path("name").asString()));
        return names;
    }

    private ObjectNode meta(RunSettings settings, Instant startedAt, byte[] casesBytes, ArrayNode turns)
            throws IOException {
        ObjectNode meta = json.createObjectNode();
        meta.put("label", settings.label());
        meta.put("ref", settings.ref());
        meta.put("sha", settings.sha());
        meta.put("repeats", settings.repeats());
        meta.put("only", String.join(",", settings.onlyConversations()));
        meta.put("startedAt", startedAt.toString());
        meta.put("finishedAt", Instant.now().toString());
        meta.put("casesSha256", sha256(casesBytes));
        meta.put("harnessSha256", Files.exists(HARNESS_SOURCE) ? sha256(Files.readAllBytes(HARNESS_SOURCE)) : null);
        Set<String> models = new LinkedHashSet<>();
        turns.forEach(turn -> {
            String model = turn.path("measures").path("model").asString(null);
            if (model != null) {
                models.add(model);
            }
        });
        ArrayNode modelList = meta.putArray("models");
        models.forEach(modelList::add);
        return meta;
    }

    private static String summaryOf(ArrayNode turns) {
        Map<String, int[]> passedAndFailed = new LinkedHashMap<>();
        turns.forEach(turn -> turn.path("checks").properties().forEach(check -> {
            int[] counts = passedAndFailed.computeIfAbsent(check.getKey(), name -> new int[2]);
            if (PASS.equals(check.getValue().asString())) {
                counts[0]++;
            } else if (FAIL.equals(check.getValue().asString())) {
                counts[1]++;
            }
        }));
        StringBuilder summary = new StringBuilder("Checks passed:");
        passedAndFailed.forEach((name, counts) -> summary.append(' ').append(name).append(' ')
                .append(counts[0]).append('/').append(counts[0] + counts[1]));
        return summary.toString();
    }

    private void seedUniverse(JsonNode cases) {
        ApolloUniverse universe = new ApolloUniverse(db);
        universe.reset();
        for (JsonNode company : cases.get("universe")) {
            List<String> keywords = new ArrayList<>();
            company.path("keywords").forEach(keyword -> keywords.add(keyword.asString()));
            universe.company(company.get("id").asString(), company.get("name").asString())
                    .industry(company.get("industry").asString())
                    .country(company.get("country").asString())
                    .city(company.get("city").asString())
                    .employees(company.get("employees").asInt())
                    .keywords(keywords.toArray(String[]::new))
                    .insert();
        }
        seedFillers(universe, cases.get("fillers"));
        universe.refreshKeywordVocabulary();
    }

    /**
     * Companies nobody asks about, so that a keyword on a handful of the named ones is rare, as it is in
     * the real universe: the niche search ignores a keyword on more than 3% of it.
     */
    private static void seedFillers(ApolloUniverse universe, JsonNode fillers) {
        List<String> keywords = new ArrayList<>();
        fillers.path("keywords").forEach(keyword -> keywords.add(keyword.asString()));
        for (int index = 0; index < fillers.get("count").asInt(); index++) {
            universe.company("filler-" + index, "Filler Company " + index)
                    .industry(fillers.get("industry").asString())
                    .country(fillers.get("country").asString())
                    .city(fillers.get("city").asString())
                    .employees(fillers.get("employees").asInt())
                    .keywords(keywords.toArray(String[]::new))
                    .insert();
        }
    }

    private String freshFirm(JsonNode cases) throws Exception {
        String email = "eval-" + UUID.randomUUID() + "@" + domain;
        createWorkspace(verifiedUser("Eval Consultant", email), "Kalem Luxury Retail");
        String admin = login(email);
        mvc.perform(put("/api/v1/workspace/persona")
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(cases.get("persona"))))
                .andExpect(status().isOk());
        return admin;
    }

    private String project(String admin, String positionTitle) throws Exception {
        String clientId = body(mvc.perform(post("/api/v1/clients")
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"customName\":\"Retail Division\"}"))
                .andReturn()).get("id").asString();
        return body(mvc.perform(post("/api/v1/projects")
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clientId", clientId,
                                "positionTitle", positionTitle))))
                .andReturn()).get("id").asString();
    }

    private void declineUpFront(String admin, String projectId, Set<String> declined) throws Exception {
        if (declined.isEmpty()) {
            return;
        }
        mvc.perform(post("/api/v1/projects/" + projectId + "/triage/bulk")
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("apolloAccountIds", List.copyOf(declined),
                                "status", "declined"))))
                .andExpect(status().isOk());
    }

    private static byte[] readCases() throws IOException {
        try (InputStream in = AssistantEval.class.getClassLoader().getResourceAsStream(CASES)) {
            if (in == null) {
                throw new IllegalStateException("No assistant eval cases at " + CASES);
            }
            return in.readAllBytes();
        }
    }

    private static String sha256(byte[] content) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
        } catch (NoSuchAlgorithmException missing) {
            throw new IllegalStateException(missing);
        }
    }

    private static String environmentOr(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value;
    }

    /** What {@code ops/eval/assistant/run.sh} passes in; every value is optional for a run by hand. */
    private record RunSettings(String label, String ref, String sha, int repeats, Path outputDirectory,
                               List<String> onlyConversations) {

        static RunSettings fromEnvironment() {
            return new RunSettings(
                    environmentOr("ASSISTANT_EVAL_LABEL", "local"),
                    environmentOr("ASSISTANT_EVAL_REF", ""),
                    environmentOr("ASSISTANT_EVAL_SHA", ""),
                    Integer.parseInt(environmentOr("ASSISTANT_EVAL_REPEATS", "1")),
                    Path.of(environmentOr("ASSISTANT_EVAL_OUT", DEFAULT_OUTPUT.toString())),
                    Arrays.stream(environmentOr("ASSISTANT_EVAL_ONLY", "").split(","))
                            .map(String::strip).filter(id -> !id.isEmpty()).toList());
        }

        boolean includes(String conversationId) {
            return onlyConversations.isEmpty() || onlyConversations.contains(conversationId);
        }

        String fileLabel() {
            return label.replaceAll("[^A-Za-z0-9._-]", "-");
        }
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class VertexModel {

        @Bean
        @Primary
        ChatModel vertexChatModel() {
            Client client = Client.builder()
                    .vertexAI(true)
                    .project(environmentOr("GOOGLE_CLOUD_PROJECT", "hak-talent-mapping"))
                    .location(environmentOr("GOOGLE_CLOUD_LOCATION", "global"))
                    .build();
            return GoogleGenAiChatModel.builder()
                    .genAiClient(client)
                    .options(GoogleGenAiChatOptions.builder().model("gemini-2.5-flash").maxOutputTokens(8192).build())
                    .build();
        }
    }
}
