package io.github.jaronie.centroidServer.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import io.github.jaronie.centroidServer.config.AppProperties;
import io.github.jaronie.centroidServer.storage.ResolvedVideo;
import io.github.jaronie.centroidServer.support.TestEnv;
import tools.jackson.databind.JsonNode;

/**
 * Runs the real processor jar in preview mode on the committed sample clip,
 * which proves the server and the jar agree on the command line and the JSON.
 * The clip is a red square, not hands, so this checks the shape of the answer,
 * not where the tips land.
 *
 * <p>Tagged integration: the jar is gitignored build output, so these skip
 * when it has not been built. See {@link TestEnv}.
 */
@Tag("integration")
class PreviewServiceJarTest {

    @TempDir
    Path tmp;

    private PreviewService service;
    private ResolvedVideo clip;

    @BeforeEach
    void setUp() throws IOException {
        String jar = TestEnv.requireProcessorJar().toString();
        Path videos = Files.createDirectories(tmp.resolve("videos"));
        Path file = TestEnv.copyTestClip(videos.resolve("clip.mp4"));
        clip = new ResolvedVideo("clip.mp4", file, tmp.resolve("clip.mp4.jpg"),
                tmp.resolve("clip.mp4.csv"), "/api/results/clip.mp4.csv", "s", false);
        service = new PreviewService(new AppProperties(videos, jar, tmp.resolve("results"),
                tmp.resolve("thumbs"), tmp.resolve("logs"), "ffmpeg"));
    }

    @Test
    @DisplayName("a frame inside the clip comes back as tips for both players")
    void frameInsideTheClip() {
        JsonNode json = service.preview(clip, "80,120", "240,120", 3);

        assertThat(json.has("error")).as(json.toString()).isFalse();
        assertThat(json.get("frame").asInt()).isEqualTo(3);
        assertThat(json.has("seconds")).isTrue();
        assertThat(json.has("merged")).isTrue();
        for (String player : new String[] { "p1", "p2" }) {
            JsonNode tip = json.get(player);
            assertThat(tip.has("found")).as(player).isTrue();
            assertThat(tip.has("src")).as(player).isTrue();
        }
    }

    @Test
    @DisplayName("a frame past the end is the jar's {frame, error}, not an exception")
    void framePastTheEnd() {
        JsonNode json = service.preview(clip, "80,120", "240,120", 500);

        assertThat(json.get("frame").asInt()).isEqualTo(500);
        assertThat(json.get("error").asString()).contains("no frame 500");
    }
}
