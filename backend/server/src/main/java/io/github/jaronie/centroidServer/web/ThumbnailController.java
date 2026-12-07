package io.github.jaronie.centroidServer.web;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.service.ThumbnailService;
import io.github.jaronie.centroidServer.storage.SessionStorage;
import jakarta.servlet.http.HttpSession;

/**
 * GET /thumbnail/{filename}: the first frame of a sample video or of one of
 * this session's uploads. An unknown name is a 500 with the spec's message,
 * as it always was for this endpoint.
 */
@RestController
public class ThumbnailController {

    private final ThumbnailService thumbnailService;
    private final SessionStorage storage;

    public ThumbnailController(ThumbnailService thumbnailService, SessionStorage storage) {
        this.thumbnailService = thumbnailService;
        this.storage = storage;
    }

    @GetMapping(value = "/thumbnail/{filename}", produces = MediaType.IMAGE_JPEG_VALUE)
    public byte[] thumbnail(@PathVariable String filename, HttpSession session) {
        return storage.find(session, filename)
                .map(thumbnailService::thumbnailFor)
                .orElseThrow(() -> ApiException.serverError("Error generating thumbnail"));
    }
}
