package io.github.jaronie.centroidServer.storage;

import java.nio.file.Path;

/**
 * One browser session's private folder:
 *
 * <pre>
 *   &lt;sessions-dir&gt;/&lt;id&gt;/videos/       uploads
 *   &lt;sessions-dir&gt;/&lt;id&gt;/results/      CSVs from this session's jobs
 *   &lt;sessions-dir&gt;/&lt;id&gt;/thumbnails/   cached first frames of the uploads
 * </pre>
 *
 * @param id   a random UUID kept in the session; never the session cookie,
 *             so the cookie value never ends up in a path or a log
 * @param root the folder itself
 */
public record SessionSpace(String id, Path root) {

    public Path videos() {
        return root.resolve("videos");
    }

    public Path results() {
        return root.resolve("results");
    }

    public Path thumbnails() {
        return root.resolve("thumbnails");
    }
}
