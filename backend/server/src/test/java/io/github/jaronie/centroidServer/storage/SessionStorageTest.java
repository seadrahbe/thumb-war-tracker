package io.github.jaronie.centroidServer.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockMultipartFile;

import io.github.jaronie.centroidServer.config.AppProperties;
import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.service.UploadService;
import io.github.jaronie.centroidServer.service.VideoLibraryService;

/**
 * Per-session storage on a real filesystem: what a session can see, that it
 * cannot see another's, and that its folder goes away at the right time.
 */
class SessionStorageTest {

    @TempDir
    Path tmp;

    private Path library;
    private Path sessions;
    private MutableClock clock;
    private SessionStorage storage;

    /** A clock the tests can move forward. */
    private static final class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-12-07T12:00:00Z");

        void advance(Duration d) {
            now = now.plus(d);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    @BeforeEach
    void setUp() throws IOException {
        library = Files.createDirectories(tmp.resolve("videos"));
        sessions = tmp.resolve("sessions");
        Files.writeString(library.resolve("sample.mp4"), "shared sample");
        clock = new MutableClock();
        storage = newStorage();
    }

    private SessionStorage newStorage() {
        AppProperties props = new AppProperties(library, "x.jar", sessions,
                tmp.resolve("thumbs"), tmp.resolve("logs"), "ffmpeg");
        return new SessionStorage(props, new VideoLibraryService(props), new UploadService(), clock);
    }

    private static MockMultipartFile video(String name) {
        return new MockMultipartFile("file", name, "video/mp4", ("bytes of " + name).getBytes());
    }

    // ------------------------------------------------------------ the space

    @Test
    @DisplayName("a session keeps one space; another session gets its own")
    void oneSpacePerSession() {
        MockHttpSession a = new MockHttpSession();
        MockHttpSession b = new MockHttpSession();

        SessionSpace first = storage.spaceFor(a);
        assertThat(storage.spaceFor(a)).isEqualTo(first);
        assertThat(storage.spaceFor(b).id()).isNotEqualTo(first.id());
        assertThat(first.root()).isEqualTo(sessions.toAbsolutePath().normalize().resolve(first.id()));
        assertThat(a.getAttribute(SessionStorage.SPACE_KEY))
                .as("the folder is named by a random id, not the session id")
                .isEqualTo(first.id())
                .isNotEqualTo(a.getId());
    }

    // ------------------------------------------------------------- uploads

    @Test
    @DisplayName("an upload goes into the session's folder, not the shared library")
    void uploadIsPrivate() throws IOException {
        MockHttpSession session = new MockHttpSession();

        String name = storage.upload(session, video("game.mp4")).filename();

        SessionSpace space = storage.spaceFor(session);
        assertThat(space.videos().resolve(name)).exists();
        assertThat(library.resolve(name)).doesNotExist();
        assertThat(storage.uploadedNames(space)).containsExactly("game.mp4");
    }

    @Test
    @DisplayName("an upload never takes a sample video's name, so it cannot hide one")
    void uploadAvoidsSampleNames() {
        assertThat(storage.upload(new MockHttpSession(), video("sample.mp4")).filename())
                .isEqualTo("sample-1.mp4");
    }

    @Test
    @DisplayName("a session can upload at most MAX_VIDEOS videos")
    void videoQuota() {
        MockHttpSession session = new MockHttpSession();
        for (int i = 0; i < SessionStorage.MAX_VIDEOS; i++) {
            storage.upload(session, video("v" + i + ".mp4"));
        }

        assertThatThrownBy(() -> storage.upload(session, video("one-more.mp4")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("up to " + SessionStorage.MAX_VIDEOS);
        // Another session has its own allowance.
        storage.upload(new MockHttpSession(), video("theirs.mp4"));
    }

    // ------------------------------------------------------------- lookups

    @Test
    @DisplayName("a session's upload resolves to its own folder, with its result inside the session")
    void findsOwnUpload() {
        MockHttpSession session = new MockHttpSession();
        storage.upload(session, video("mine.mp4"));
        SessionSpace space = storage.spaceFor(session);

        ResolvedVideo v = storage.require(session, "mine.mp4");

        assertThat(v.uploaded()).isTrue();
        assertThat(v.file()).isEqualTo(space.videos().resolve("mine.mp4"));
        assertThat(v.thumbnailFile()).isEqualTo(space.thumbnails().resolve("mine.mp4.jpg"));
        assertThat(v.resultFile()).isEqualTo(space.results().resolve("mine.mp4.csv"));
        assertThat(v.resultUrl()).isEqualTo("/api/results/mine.mp4.csv");
        assertThat(v.spaceId()).isEqualTo(space.id());
    }

    @Test
    @DisplayName("a sample video resolves to the library, but its result is still private")
    void findsSample() {
        MockHttpSession session = new MockHttpSession();

        ResolvedVideo v = storage.require(session, "sample.mp4");

        assertThat(v.uploaded()).isFalse();
        assertThat(v.file()).isEqualTo(library.resolve("sample.mp4").toAbsolutePath().normalize());
        assertThat(v.resultFile().startsWith(storage.spaceFor(session).results())).isTrue();
    }

    @Test
    @DisplayName("another session's upload, a traversal or an unknown name is a 400")
    void cannotReachOthers() {
        MockHttpSession mine = new MockHttpSession();
        MockHttpSession theirs = new MockHttpSession();
        storage.upload(mine, video("private.mp4"));

        assertThat(storage.find(theirs, "private.mp4")).isEmpty();
        assertThat(storage.find(theirs, "../" + storage.spaceFor(mine).id() + "/videos/private.mp4"))
                .isEmpty();
        assertThat(storage.find(theirs, "../videos/sample.mp4")).isEmpty();
        assertThat(storage.find(theirs, "")).isEmpty();
        assertThatThrownBy(() -> storage.require(theirs, "ghost.mp4"))
                .isInstanceOf(ApiException.class)
                .hasMessage("Unknown video: ghost.mp4");
    }

    @Test
    @DisplayName("results are readable only by the session that wrote them")
    void resultsArePrivate() throws IOException {
        MockHttpSession mine = new MockHttpSession();
        MockHttpSession theirs = new MockHttpSession();
        Path csv = storage.require(mine, "sample.mp4").resultFile();
        Files.createDirectories(csv.getParent());
        Files.writeString(csv, "seconds,x,y\n");

        assertThat(storage.result(mine, "sample.mp4.csv")).contains(csv);
        assertThat(storage.result(theirs, "sample.mp4.csv")).isEmpty();
        assertThat(storage.result(mine, "sample.mp4")).as("only .csv files").isEmpty();
        assertThat(storage.result(mine, "../" + storage.spaceFor(theirs).id() + "/results/x.csv")).isEmpty();
    }

    // ------------------------------------------------------------ lifetime

    @Test
    @DisplayName("the folder is deleted when the session ends")
    void deletedWhenSessionEnds() {
        MockHttpSession session = new MockHttpSession();
        storage.upload(session, video("a.mp4"));
        String id = storage.spaceFor(session).id();
        assertThat(storage.exists(id)).isTrue();

        storage.sessionEnded(id);

        assertThat(storage.exists(id)).isFalse();
    }

    @Test
    @DisplayName("a session that ends mid-job keeps its folder until the job lets go")
    void keptWhileInUse() {
        MockHttpSession session = new MockHttpSession();
        storage.upload(session, video("a.mp4"));
        String id = storage.spaceFor(session).id();

        storage.acquire(id);
        storage.acquire(id);
        storage.sessionEnded(id);
        assertThat(storage.exists(id)).isTrue();

        storage.release(id);
        assertThat(storage.exists(id)).as("one job still running").isTrue();

        storage.release(id);
        assertThat(storage.exists(id)).isFalse();
    }

    @Test
    @DisplayName("the sweep removes spaces idle too long, but not busy or recent ones")
    void sweep() {
        MockHttpSession idle = new MockHttpSession();
        MockHttpSession busy = new MockHttpSession();
        MockHttpSession recent = new MockHttpSession();
        storage.upload(idle, video("a.mp4"));
        storage.upload(busy, video("b.mp4"));
        String idleId = storage.spaceFor(idle).id();
        String busyId = storage.spaceFor(busy).id();
        storage.acquire(busyId);

        clock.advance(SessionStorage.MAX_IDLE.plusMinutes(1));
        storage.upload(recent, video("c.mp4"));
        String recentId = storage.spaceFor(recent).id();

        storage.sweep();

        assertThat(storage.exists(idleId)).isFalse();
        assertThat(storage.exists(busyId)).isTrue();
        assertThat(storage.exists(recentId)).isTrue();
    }

    @Test
    @DisplayName("on startup, leftover spaces are removed and nothing else is touched")
    void startupWipe() throws IOException {
        String leftover = UUID.randomUUID().toString();
        Files.createDirectories(sessions.resolve(leftover).resolve("videos"));
        Files.writeString(sessions.resolve(leftover).resolve("videos").resolve("old.mp4"), "x");
        Path unrelated = Files.createDirectories(sessions.resolve("keep-me"));

        newStorage();

        assertThat(sessions.resolve(leftover)).doesNotExist();
        assertThat(unrelated).exists();
    }
}
