package io.github.jaronie.centroidServer.web;

import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import io.github.jaronie.centroidServer.model.UploadRecord;
import io.github.jaronie.centroidServer.storage.SessionStorage;
import jakarta.servlet.http.HttpSession;

/**
 * POST /api/uploads and GET /api/uploads.
 *
 * <p>An upload is private to the browser session that sent it (the JSESSIONID
 * cookie): it is saved in that session's folder, can be previewed and
 * processed only by that session, and is deleted when the session ends.
 */
@RestController
public class UploadController {

    /** Session attribute holding this session's upload records, oldest first. */
    static final String SESSION_KEY = "uploads";

    private final SessionStorage storage;

    public UploadController(SessionStorage storage) {
        this.storage = storage;
    }

    /** Multipart form field "file". 201 with the stored upload. */
    @PostMapping("/api/uploads")
    @ResponseStatus(HttpStatus.CREATED)
    public UploadRecord upload(@RequestParam(value = "file", required = false) MultipartFile file,
                               HttpSession session) {
        UploadRecord saved = storage.upload(session, file);
        synchronized (session) {
            List<UploadRecord> list = records(session);
            list.add(saved);
            // Set again so a replicated or persisted session sees the change.
            session.setAttribute(SESSION_KEY, list);
        }
        return saved;
    }

    /** This session's uploads, newest first. Files that are gone are left out. */
    @GetMapping("/api/uploads")
    public List<UploadRecord> sessionUploads(HttpSession session) {
        List<UploadRecord> mine;
        synchronized (session) {
            mine = new ArrayList<>(records(session));
        }
        if (mine.isEmpty()) {
            return mine;
        }
        List<String> present = storage.uploadedNames(storage.spaceFor(session));
        List<UploadRecord> result = new ArrayList<>();
        for (int i = mine.size() - 1; i >= 0; i--) {
            if (present.contains(mine.get(i).filename())) {
                result.add(mine.get(i));
            }
        }
        return result;
    }

    @SuppressWarnings("unchecked")
    private static List<UploadRecord> records(HttpSession session) {
        Object value = session.getAttribute(SESSION_KEY);
        return value instanceof List<?> list ? new ArrayList<>((List<UploadRecord>) list) : new ArrayList<>();
    }
}
