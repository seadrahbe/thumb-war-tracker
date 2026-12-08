package io.github.jaronie.centroidServer.storage;

import java.nio.file.Path;

/**
 * A video name a request asked for, resolved to where everything about it
 * lives. Built by {@link SessionStorage#require}, so whoever holds one knows
 * the name was checked and the file exists.
 *
 * @param filename      the name as the client knows it
 * @param file          the video on disk: the session's own upload, or a
 *                      sample video from the shared library
 * @param thumbnailFile where its first-frame JPEG is cached
 * @param resultFile    where a processing job writes its CSV; always inside
 *                      the session, so results are private
 * @param resultUrl     the URL that serves that CSV to the same session
 * @param spaceId       the session space the result belongs to
 * @param uploaded      whether this is the session's own upload
 */
public record ResolvedVideo(String filename, Path file, Path thumbnailFile, Path resultFile,
                            String resultUrl, String spaceId, boolean uploaded) {
}
