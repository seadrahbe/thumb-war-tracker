package io.github.jaronie.centroidServer.model;

import java.io.Serializable;

/**
 * One video uploaded in a browser session.
 *
 * @param filename   the name it was saved under, which may differ from the
 *                   name it was uploaded with (see UploadService)
 * @param original   the name the browser sent
 * @param sizeBytes  file size
 * @param uploadedAt ISO-8601 instant
 */
public record UploadRecord(String filename, String original, long sizeBytes, String uploadedAt)
        implements Serializable {
}
