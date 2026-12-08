package io.github.jaronie.centroidServer.storage;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import io.github.jaronie.centroidServer.config.AppProperties;
import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.model.UploadRecord;
import io.github.jaronie.centroidServer.service.UploadService;
import io.github.jaronie.centroidServer.service.VideoLibraryService;
import jakarta.servlet.http.HttpSession;

/**
 * Per-session file storage, with no database: each browser session gets a
 * private folder for its uploads and results, and the folder is deleted when
 * the session ends.
 *
 * <p>Uploads never join the shared library. The shared library (the videos
 * directory) still holds the sample videos everyone can use; a session's own
 * uploads are visible only to that session.
 *
 * <p>Folders are removed in three ways, so none is left behind:
 * <ol>
 *   <li>when the session ends ({@link SessionCleanupListener}), unless a job
 *       or preview is still using it, in which case it goes when that
 *       finishes;</li>
 *   <li>on startup, since sessions live in memory and a restart ends them
 *       all;</li>
 *   <li>by an hourly sweep of anything idle for longer than
 *       {@link #MAX_IDLE}, in case the first two missed it.</li>
 * </ol>
 */
@Service
public class SessionStorage {

    private static final Logger log = LoggerFactory.getLogger(SessionStorage.class);

    /** Session attribute holding this session's space id. */
    public static final String SPACE_KEY = "storageSpaceId";

    /** Per-session limits, since nothing else stops one session filling the disk. */
    public static final int MAX_VIDEOS = 5;
    public static final long MAX_TOTAL_BYTES = 2L * 1024 * 1024 * 1024;

    /** Well past the 30-minute session timeout, so only true leftovers are swept. */
    static final Duration MAX_IDLE = Duration.ofHours(2);

    /** Only folders named like this are ever deleted, whatever sessions-dir points at. */
    private static final Pattern SPACE_ID =
            Pattern.compile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$");

    private final AppProperties props;
    private final VideoLibraryService library;
    private final UploadService uploads;
    private final Clock clock;

    /** Space id -> how many jobs or previews are using it right now. */
    private final Map<String, Integer> inUse = new ConcurrentHashMap<>();
    /** Spaces whose session ended while in use; deleted when the last user lets go. */
    private final Set<String> pendingDelete = ConcurrentHashMap.newKeySet();
    /** Space id -> last time a request touched it, in clock millis. */
    private final Map<String, Long> lastSeen = new ConcurrentHashMap<>();

    @Autowired
    public SessionStorage(AppProperties props, VideoLibraryService library, UploadService uploads) {
        this(props, library, uploads, Clock.systemUTC());
    }

    SessionStorage(AppProperties props, VideoLibraryService library, UploadService uploads, Clock clock) {
        this.props = props;
        this.library = library;
        this.uploads = uploads;
        this.clock = clock;
        wipeLeftovers();
    }

    // ------------------------------------------------------------ the space

    /** This session's space, created on first use. */
    public SessionSpace spaceFor(HttpSession session) {
        String id;
        synchronized (session) {
            Object existing = session.getAttribute(SPACE_KEY);
            if (existing instanceof String s && SPACE_ID.matcher(s).matches()) {
                id = s;
            } else {
                id = UUID.randomUUID().toString();
                session.setAttribute(SPACE_KEY, id);
            }
        }
        lastSeen.put(id, clock.millis());
        return space(id);
    }

    private SessionSpace space(String id) {
        return new SessionSpace(id, root().resolve(id));
    }

    private Path root() {
        return props.sessionsDir().toAbsolutePath().normalize();
    }

    // ---------------------------------------------------------- the videos

    /** The names of this session's uploads, sorted. */
    public List<String> uploadedNames(SessionSpace space) {
        Path dir = space.videos();
        if (!Files.isDirectory(dir)) {
            return List.of();
        }
        try (Stream<Path> entries = Files.list(dir)) {
            return entries
                    .filter(Files::isRegularFile)
                    .map(p -> p.getFileName().toString())
                    .filter(VideoLibraryService::looksLikeVideo)
                    .sorted()
                    .toList();
        } catch (IOException e) {
            throw ApiException.serverError("Error reading your uploads", e);
        }
    }

    /**
     * Saves an upload into this session's space.
     *
     * @throws ApiException 400 past the per-session limits, or for a file
     *                      UploadService refuses
     */
    public UploadRecord upload(HttpSession session, MultipartFile file) {
        SessionSpace space = spaceFor(session);
        List<String> mine = uploadedNames(space);
        if (mine.size() >= MAX_VIDEOS) {
            throw ApiException.badRequest("You can upload up to " + MAX_VIDEOS
                    + " videos per session.");
        }
        long used = 0;
        for (String name : mine) {
            used += size(space.videos().resolve(name));
        }
        if (file != null && used + file.getSize() > MAX_TOTAL_BYTES) {
            throw ApiException.badRequest("That would pass the 2 GB limit for one session.");
        }
        // A name already used by a sample video is taken too, so an upload
        // never hides one.
        return uploads.save(file, space.videos(), library.listVideoNames());
    }

    /** The video a name refers to for this session, if any. Session uploads win over samples. */
    public Optional<ResolvedVideo> find(HttpSession session, String filename) {
        if (filename == null || filename.isBlank()) {
            return Optional.empty();
        }
        SessionSpace space = spaceFor(session);
        Path result = space.results().resolve(filename + ".csv");
        String url = "/api/results/" + filename + ".csv";

        // Checked against a directory listing, never by resolving the name as
        // a path, which is what rules out ../ and absolute paths.
        if (uploadedNames(space).contains(filename)) {
            return Optional.of(new ResolvedVideo(filename, space.videos().resolve(filename),
                    space.thumbnails().resolve(filename + ".jpg"), result, url, space.id(), true));
        }
        if (library.isKnownVideo(filename)) {
            return Optional.of(new ResolvedVideo(filename, props.videoFile(filename),
                    props.thumbnailFile(filename), result, url, space.id(), false));
        }
        return Optional.empty();
    }

    /** As {@link #find}, but an unknown name is a 400. */
    public ResolvedVideo require(HttpSession session, String filename) {
        return find(session, filename)
                .orElseThrow(() -> ApiException.badRequest("Unknown video: " + filename));
    }

    /**
     * A CSV this session's jobs wrote, if it exists. Again checked against a
     * listing, so another session's results can never be reached.
     */
    public Optional<Path> result(HttpSession session, String name) {
        SessionSpace space = spaceFor(session);
        Path dir = space.results();
        if (name == null || !name.endsWith(".csv") || !Files.isDirectory(dir)) {
            return Optional.empty();
        }
        try (Stream<Path> entries = Files.list(dir)) {
            return entries
                    .filter(Files::isRegularFile)
                    .filter(p -> p.getFileName().toString().equals(name))
                    .findFirst();
        } catch (IOException e) {
            throw ApiException.serverError("Error reading your results", e);
        }
    }

    // ------------------------------------------------------------ lifetime

    /** Marks the space as in use by a job or preview, so it outlives its session until released. */
    public void acquire(String spaceId) {
        if (spaceId != null) {
            inUse.merge(spaceId, 1, Integer::sum);
        }
    }

    /** The job or preview is finished with the space. */
    public void release(String spaceId) {
        if (spaceId == null) {
            return;
        }
        Integer left = inUse.computeIfPresent(spaceId, (id, n) -> n <= 1 ? null : n - 1);
        if (left == null) {
            lastSeen.put(spaceId, clock.millis());
            if (pendingDelete.remove(spaceId)) {
                delete(spaceId);
            }
        }
    }

    /** The session ended. Deletes its space now, or when the last job using it finishes. */
    public void sessionEnded(String spaceId) {
        if (spaceId == null || !SPACE_ID.matcher(spaceId).matches()) {
            return;
        }
        if (inUse.containsKey(spaceId)) {
            pendingDelete.add(spaceId);
            // Released between the check and the add: nobody else will delete it.
            if (!inUse.containsKey(spaceId) && pendingDelete.remove(spaceId)) {
                delete(spaceId);
            }
            return;
        }
        delete(spaceId);
    }

    /** Hourly: removes any space idle past MAX_IDLE that nothing is using. */
    @Scheduled(fixedDelayString = "PT1H", initialDelayString = "PT1H")
    public void sweep() {
        long cutoff = clock.millis() - MAX_IDLE.toMillis();
        for (String id : spaceIds()) {
            if (inUse.containsKey(id)) {
                continue;
            }
            Long seen = lastSeen.get(id);
            if (seen == null || seen < cutoff) {
                log.info("Sweeping idle session space {}", id);
                delete(id);
            }
        }
    }

    /** Sessions are in memory, so after a restart every space on disk is an orphan. */
    private void wipeLeftovers() {
        List<String> ids = spaceIds();
        if (!ids.isEmpty()) {
            log.info("Removing {} session space(s) left from before the restart", ids.size());
        }
        ids.forEach(this::delete);
    }

    private List<String> spaceIds() {
        Path root = root();
        if (!Files.isDirectory(root)) {
            return List.of();
        }
        try (Stream<Path> entries = Files.list(root)) {
            return entries
                    .filter(Files::isDirectory)
                    .map(p -> p.getFileName().toString())
                    .filter(name -> SPACE_ID.matcher(name).matches())
                    .toList();
        } catch (IOException e) {
            log.warn("Could not list {}", root, e);
            return List.of();
        }
    }

    private void delete(String spaceId) {
        lastSeen.remove(spaceId);
        Path dir = space(spaceId).root();
        if (!Files.exists(dir)) {
            return;
        }
        try {
            deleteTree(dir);
            log.info("Deleted session space {}", spaceId);
        } catch (IOException | UncheckedIOException e) {
            log.warn("Could not fully delete {}; the sweep will try again", dir, e);
        }
    }

    private static void deleteTree(Path dir) throws IOException {
        Files.walkFileTree(dir, new SimpleFileVisitor<>() {
            @Override
            public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) throws IOException {
                Files.deleteIfExists(file);
                return FileVisitResult.CONTINUE;
            }

            @Override
            public FileVisitResult postVisitDirectory(Path d, IOException e) throws IOException {
                Files.deleteIfExists(d);
                return FileVisitResult.CONTINUE;
            }
        });
    }

    private static long size(Path file) {
        try {
            return Files.size(file);
        } catch (IOException e) {
            return 0;
        }
    }

    /** For tests: whether a space folder exists on disk. */
    boolean exists(String spaceId) {
        return Files.isDirectory(space(spaceId).root());
    }
}
