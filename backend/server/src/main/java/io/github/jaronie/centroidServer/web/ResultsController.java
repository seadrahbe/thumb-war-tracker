package io.github.jaronie.centroidServer.web;

import java.nio.file.Path;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.storage.SessionStorage;
import jakarta.servlet.http.HttpSession;

/**
 * GET /api/results/{name}.csv: a finished job's CSV, served only to the
 * session that ran the job. This is the URL a done job's "result" points at.
 * Any other session, or a name it never produced, gets a 404.
 */
@RestController
public class ResultsController {

    private static final MediaType CSV = MediaType.parseMediaType("text/csv");

    private final SessionStorage storage;

    public ResultsController(SessionStorage storage) {
        this.storage = storage;
    }

    @GetMapping("/api/results/{name}")
    public ResponseEntity<Resource> result(@PathVariable String name, HttpSession session) {
        Path file = storage.result(session, name)
                .orElseThrow(() -> ApiException.notFound("Result not found"));
        return ResponseEntity.ok().contentType(CSV).body(new FileSystemResource(file));
    }
}
