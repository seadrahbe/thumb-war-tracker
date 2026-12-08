package io.github.jaronie.centroidServer.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

/**
 * The parts of PreviewService that need neither the jar nor a video: the
 * command line it builds and how it finds the JSON in the jar's output.
 * {@link PreviewServiceJarTest} runs the real jar.
 */
class PreviewServiceTest {

    @Test
    @DisplayName("the command uses the jar's preview mode with the frozen --seed syntax")
    void command() {
        List<String> command = PreviewService.command(
                Path.of("/x/centroidFinder.jar"), Path.of("/v/clip.mp4"), "210,215", "430,200", 12);

        assertThat(command).containsExactly(
                "java", "-jar", "/x/centroidFinder.jar",
                "/v/clip.mp4", "000000", "0",
                "--seed=P1:210,215", "--seed=P2:430,200",
                "--preview-frame=12");
    }

    @Test
    @DisplayName("the JSON line is found after the jar's notes on stderr")
    void parseSkipsNotes() {
        JsonNode json = PreviewService.parse(
                "Ignored by the hand tracker: --crop. It finds its own area.\n"
                        + "{\"frame\":0,\"seconds\":0.000,\"merged\":false,"
                        + "\"p1\":{\"found\":true,\"x\":1,\"y\":2,\"src\":\"MERGED\"},"
                        + "\"p2\":{\"found\":false,\"src\":\"MISSING\"}}\n");

        assertThat(json).isNotNull();
        assertThat(json.get("frame").asInt()).isZero();
        assertThat(json.get("p1").get("x").asInt()).isEqualTo(1);
        assertThat(json.get("p2").get("src").asString()).isEqualTo("MISSING");
    }

    @Test
    @DisplayName("an error frame is still the jar's JSON")
    void parseErrorFrame() {
        JsonNode json = PreviewService.parse("{\"frame\":7,\"error\":\"video has no frame 7\"}");

        assertThat(json.get("error").asString()).isEqualTo("video has no frame 7");
    }

    @Test
    @DisplayName("output with no JSON, or only broken JSON, is null")
    void parseNothing() {
        assertThat(PreviewService.parse("")).isNull();
        assertThat(PreviewService.parse("Both seeds are required: --seed=P1:X,Y --seed=P2:X,Y")).isNull();
        assertThat(PreviewService.parse("{\"frame\":")).isNull();
        assertThat(PreviewService.parse("{\"other\":1}")).isNull();
    }
}
