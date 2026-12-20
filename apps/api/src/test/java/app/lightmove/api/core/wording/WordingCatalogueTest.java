package app.lightmove.api.core.wording;

import static org.assertj.core.api.Assertions.assertThat;

import app.lightmove.api.core.wording.service.WordingCatalogue;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class WordingCatalogueTest {

    private final WordingCatalogue catalogue = new WordingCatalogue(JsonMapper.builder().build());

    @Test
    @DisplayName("names the keys it does not hold, and only those")
    void namesTheMissingKeys() {
        assertThat(catalogue.missing(List.of("emails.verification.body", "reports.cover.title", "no.such.text")))
                .containsExactly("no.such.text");
    }

    @Test
    @DisplayName("finds every never-on-screen word a text holds, in the list's order")
    void findsEveryListedWord() {
        assertThat(catalogue.neverOnScreenWordsIn("Nylas, then enrichment")).containsExactly("Nylas", "enrichment");
    }

    @Test
    @DisplayName("never loads a control's words: they are translated with the release, never offered or overridden")
    void leavesControlsOut() throws IOException {
        List<String> controls;
        try (InputStream web = getClass().getResourceAsStream("/wording/web.catalogue.json")) {
            JsonNode entries = JsonMapper.builder().build().readTree(web).get("entries");
            controls = StreamSupport.stream(entries.spliterator(), false)
                    .filter(entry -> "control".equals(entry.get("kind").asText()))
                    .map(entry -> entry.get("key").asText())
                    .toList();
        }
        assertThat(controls).isNotEmpty();
        assertThat(controls).allSatisfy(key -> assertThat(catalogue.entry(key)).isEmpty());
        assertThat(catalogue.entry("errors.NOT_FOUND")).isPresent();
    }
}
