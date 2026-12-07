package io.github.jaronie.centroidServer.web;

import java.util.Locale;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.storage.ResolvedVideo;
import io.github.jaronie.centroidServer.storage.SessionStorage;
import jakarta.servlet.http.HttpSession;

/**
 * GET /api/media/{filename}: the video file itself, for the page's player.
 *
 * <p>Resolved through the session like every other endpoint, so an upload
 * plays only for the session that uploaded it. Returning a Resource lets
 * Spring answer Range requests with 206 Partial Content, which is what lets
 * the browser seek without downloading the whole file first.
 */
@RestController
public class MediaController {

    private final SessionStorage storage;

    public MediaController(SessionStorage storage) {
        this.storage = storage;
    }

    @GetMapping("/api/media/{filename}")
    public ResponseEntity<Resource> media(@PathVariable String filename, HttpSession session) {
        ResolvedVideo video = storage.find(session, filename)
                .orElseThrow(() -> ApiException.notFound("Video not found"));
        return ResponseEntity.ok()
                .contentType(typeOf(filename))
                .body(new FileSystemResource(video.file()));
    }

    /**
     * The type to send for a video name. MOV and M4V are sent as MP4: phone
     * clips in those containers are usually H.264 or HEVC in an MP4-compatible
     * layout, and browsers that would refuse "video/quicktime" play them when
     * told they are MP4. Whether a codec plays is still up to the browser.
     */
    static MediaType typeOf(String filename) {
        String name = filename.toLowerCase(Locale.ROOT);
        if (name.endsWith(".mp4") || name.endsWith(".m4v") || name.endsWith(".mov")) {
            return MediaType.parseMediaType("video/mp4");
        }
        if (name.endsWith(".webm")) {
            return MediaType.parseMediaType("video/webm");
        }
        if (name.endsWith(".mkv")) {
            return MediaType.parseMediaType("video/x-matroska");
        }
        if (name.endsWith(".avi")) {
            return MediaType.parseMediaType("video/x-msvideo");
        }
        return MediaType.APPLICATION_OCTET_STREAM;
    }
}
