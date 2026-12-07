package io.github.jaronie.centroidServer.web;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.service.PreviewService;
import io.github.jaronie.centroidServer.storage.ResolvedVideo;
import io.github.jaronie.centroidServer.storage.SessionStorage;
import jakarta.servlet.http.HttpSession;
import tools.jackson.databind.JsonNode;

/**
 * GET /preview/{filename}?p1Seed=X,Y&amp;p2Seed=X,Y[&amp;frame=N]
 *
 * <p>Where the tracker puts each thumb tip on frame N (default 0), so the two
 * hand clicks can be checked before the whole video is processed. Seeds are
 * clicks on each player's HAND in full-size video pixels, P1 on the left, the
 * same as {@code POST /process}. The video is one of this session's uploads or
 * a sample video.
 *
 * <ul>
 *   <li>200 {@code {frame, seconds, merged, p1: {found, x, y, src}, p2: {...}}}.
 *       A thumb hidden under a pin is {@code {found: false, src: "MISSING"}}.</li>
 *   <li>400 {@code {error}} for a bad request: unknown video, missing or
 *       malformed seeds, a bad frame number.</li>
 *   <li>422 {@code {frame, error}} when the request was fine but the tracker
 *       could not produce that frame, for example a frame past the end.</li>
 *   <li>500 {@code {error}} when the processor itself failed.</li>
 * </ul>
 */
@RestController
public class PreviewController {

    private final SessionStorage storage;
    private final PreviewService previews;

    public PreviewController(SessionStorage storage, PreviewService previews) {
        this.storage = storage;
        this.previews = previews;
    }

    @GetMapping("/preview/{filename}")
    public ResponseEntity<JsonNode> preview(
            @PathVariable String filename,
            @RequestParam Map<String, String> query,
            HttpSession session) {

        String p1 = ThumbWarQuery.value(query, "p1Seed");
        String p2 = ThumbWarQuery.value(query, "p2Seed");
        if (p1 == null || p2 == null) {
            throw ApiException.badRequest("p1Seed and p2Seed are required.");
        }
        ThumbWarQuery.point("p1Seed", p1);
        ThumbWarQuery.point("p2Seed", p2);
        int frame = frame(ThumbWarQuery.value(query, "frame"));

        ResolvedVideo video = storage.require(session, filename);

        // Held for the length of the preview, so the session's folder is not
        // deleted while the processor is reading the video.
        JsonNode tips;
        storage.acquire(video.spaceId());
        try {
            tips = previews.preview(video, p1, p2, frame);
        } finally {
            storage.release(video.spaceId());
        }
        if (tips.has("error")) {
            return ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT).body(tips);
        }
        return ResponseEntity.ok(tips);
    }

    private static int frame(String value) {
        if (value == null) {
            return 0;
        }
        int frame;
        try {
            frame = Integer.parseInt(value);
        } catch (NumberFormatException e) {
            throw ApiException.badRequest("frame must be an integer.");
        }
        if (frame < 0) {
            throw ApiException.badRequest("frame must be zero or greater.");
        }
        return frame;
    }
}
