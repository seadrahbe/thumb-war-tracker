package io.github.jaronie.centroidServer.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.Collection;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.model.UploadRecord;

/**
 * Saves one uploaded video into a folder: checks it is a video, gives it a
 * safe name, and writes it so that a half-finished upload is never seen.
 *
 * <p>Which folder, and any limits, are SessionStorage's concern.
 */
@Service
public class UploadService {

    private static final Logger log = LoggerFactory.getLogger(UploadService.class);

    /**
     * Stores the file in {@code dir} and returns what was stored.
     *
     * @param reserved names that are taken even though they are not in
     *                 {@code dir}, such as the sample videos' names
     * @throws ApiException 400 for an empty file or a name that is not a video,
     *                      500 if it cannot be written
     */
    public UploadRecord save(MultipartFile file, Path dir, Collection<String> reserved) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Choose a video file to upload.");
        }
        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        String safe = safeName(original);
        if (!VideoLibraryService.looksLikeVideo(safe)) {
            throw ApiException.badRequest(
                    "Only video files can be uploaded (.mp4, .mov, .avi, .mkv, .webm, .m4v).");
        }

        Path target = dir.toAbsolutePath().normalize();
        try {
            Files.createDirectories(target);
            // Written under a name that is not listed as a video, then moved
            // into place, so a half-written upload never shows up.
            Path temp = Files.createTempFile(target, ".upload-", ".part");
            try {
                try (InputStream in = file.getInputStream()) {
                    Files.copy(in, temp, StandardCopyOption.REPLACE_EXISTING);
                }
                Path saved = claimName(target, safe, reserved);
                Files.move(temp, saved, StandardCopyOption.ATOMIC_MOVE);
                log.info("Uploaded {} as {} ({} bytes)", original, saved.getFileName(), file.getSize());
                return new UploadRecord(saved.getFileName().toString(), original, file.getSize(),
                        Instant.now().toString());
            } finally {
                Files.deleteIfExists(temp);
            }
        } catch (IOException e) {
            log.error("Could not save upload {}", original, e);
            throw ApiException.serverError("Error saving the upload", e);
        }
    }

    /**
     * The name to save under: the last path segment only (a browser may send a
     * full Windows path), with anything outside letters, digits, dot, dash and
     * underscore replaced. That rules out path traversal and URL trouble, since
     * the name ends up in URLs like /preview/{filename}.
     */
    static String safeName(String original) {
        String base = original.replace('\\', '/');
        base = base.substring(base.lastIndexOf('/') + 1).trim();
        String cleaned = base.replaceAll("[^A-Za-z0-9._-]", "_");
        // No hidden or dot-only names.
        cleaned = cleaned.replaceAll("^[.]+", "");
        return cleaned.isEmpty() ? "upload" : cleaned;
    }

    /**
     * A path in dir that does not exist yet and is not reserved: the name
     * itself, or the name with -1, -2, ... before the extension. Uploading a
     * clip twice keeps both.
     */
    static Path claimName(Path dir, String name, Collection<String> reserved) {
        int dot = name.lastIndexOf('.');
        String stem = dot > 0 ? name.substring(0, dot) : name;
        String ext = dot > 0 ? name.substring(dot).toLowerCase(Locale.ROOT) : "";
        String candidate = stem + ext;
        for (int i = 1; Files.exists(dir.resolve(candidate)) || reserved.contains(candidate); i++) {
            candidate = stem + "-" + i + ext;
        }
        return dir.resolve(candidate);
    }
}
