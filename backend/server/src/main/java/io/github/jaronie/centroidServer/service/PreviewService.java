package io.github.jaronie.centroidServer.service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import io.github.jaronie.centroidServer.config.AppProperties;
import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.storage.ResolvedVideo;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

/**
 * Where the tracker puts each thumb tip on one frame, for checking the two
 * hand clicks before a whole video is processed.
 *
 * <p>Runs the processor jar's {@code --preview-frame=N} mode and returns the
 * one line of JSON it prints. The tip-finding code lives only in the
 * processor, so the server asks it rather than keeping a second copy.
 *
 * <p>Synchronous, unlike a processing job. The tracker still has to follow the
 * hands through every frame before N, but a preview of an early frame takes a
 * few seconds, and the timeout below bounds a late one.
 */
@Service
public class PreviewService {

    private static final Logger log = LoggerFactory.getLogger(PreviewService.class);

    static final String ERROR = "Error previewing frame";

    /** Generous: a late frame means tracking every frame before it. */
    private static final long TIMEOUT_SECONDS = 120;

    /**
     * The jar requires a colour and a threshold before any flags, but the hand
     * tracker does not use them (it finds skin by its red share). Any valid
     * values do.
     */
    private static final String UNUSED_COLOR = "000000";
    private static final String UNUSED_THRESHOLD = "0";

    private static final ObjectMapper JSON = JsonMapper.builder().build();

    private final AppProperties props;

    public PreviewService(AppProperties props) {
        this.props = props;
    }

    /**
     * The jar's JSON for one frame, either
     * {@code {frame, seconds, merged, p1: {found, x, y, src}, p2: {...}}} or,
     * when the tracker could not produce that frame, {@code {frame, error}}.
     *
     * <p>The caller has already resolved the video and checked the seeds.
     *
     * @throws ApiException 500 when the jar fails, times out, or prints no JSON
     */
    public JsonNode preview(ResolvedVideo video, String p1Seed, String p2Seed, int frame) {
        String filename = video.filename();
        Path output = null;
        try {
            output = Files.createTempFile("preview-", ".log");
            List<String> command = command(props.jarFile(), video.file(),
                    p1Seed, p2Seed, frame);
            log.debug("Preview command: {}", command);

            // Both streams to one file: stdout carries the JSON, stderr the
            // jar's notes and any failure. Reading a file after the process
            // ends, rather than its pipe while it runs, is what lets the
            // timeout below work without a reader thread.
            Process process = new ProcessBuilder(command)
                    .redirectErrorStream(true)
                    .redirectOutput(output.toFile())
                    .start();

            if (!process.waitFor(TIMEOUT_SECONDS, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                log.warn("Preview of {} frame {} timed out after {}s", filename, frame, TIMEOUT_SECONDS);
                throw ApiException.serverError(ERROR + ": timed out");
            }

            String text = Files.readString(output, StandardCharsets.UTF_8);
            JsonNode json = parse(text);
            if (json == null) {
                // The jar reports bad arguments and crashes on stderr and
                // still exits 0, so a missing JSON line is the failure signal.
                log.warn("Preview of {} frame {} printed no JSON (exit {}):\n{}",
                        filename, frame, process.exitValue(), text);
                throw ApiException.serverError(ERROR);
            }
            return json;

        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw ApiException.serverError(ERROR, e);
        } catch (IOException e) {
            log.error("Preview of {} frame {} failed", filename, frame, e);
            throw ApiException.serverError(ERROR, e);
        } finally {
            if (output != null) {
                try {
                    Files.deleteIfExists(output);
                } catch (IOException e) {
                    log.debug("Could not delete {}", output, e);
                }
            }
        }
    }

    /** The jar command line for one preview. Package-private for the tests. */
    static List<String> command(Path jar, Path video, String p1Seed, String p2Seed, int frame) {
        return List.of(
                "java", "-jar", jar.toString(),
                video.toString(), UNUSED_COLOR, UNUSED_THRESHOLD,
                "--seed=P1:" + p1Seed,
                "--seed=P2:" + p2Seed,
                "--preview-frame=" + frame);
    }

    /**
     * The JSON object from the jar's output, or null if there is none. The
     * jar prints exactly one JSON line; the last line that looks like one is
     * taken so that any note printed before it is skipped.
     */
    static JsonNode parse(String output) {
        String[] lines = output.split("\\R");
        for (int i = lines.length - 1; i >= 0; i--) {
            String line = lines[i].trim();
            if (!line.startsWith("{")) {
                continue;
            }
            try {
                JsonNode node = JSON.readTree(line);
                if (node.isObject() && node.has("frame")) {
                    return node;
                }
            } catch (JacksonException e) {
                // Not the jar's JSON; keep looking.
            }
        }
        return null;
    }
}
