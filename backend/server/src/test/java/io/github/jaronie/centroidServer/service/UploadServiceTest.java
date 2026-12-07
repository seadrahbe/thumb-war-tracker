package io.github.jaronie.centroidServer.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import io.github.jaronie.centroidServer.config.AppProperties;
import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.model.UploadRecord;

/**
 * Real filesystem: where an upload lands, under what name, and what is refused.
 * The folder here stands in for a session's videos folder.
 */
class UploadServiceTest {

    @TempDir
    Path tmp;

    private Path videos;
    private UploadService service;
    private VideoLibraryService library;

    @BeforeEach
    void setUp() throws IOException {
        videos = Files.createDirectories(tmp.resolve("videos"));
        AppProperties props = new AppProperties(videos, "x.jar", tmp.resolve("sessions"),
                tmp.resolve("thumbs"), tmp.resolve("logs"), "ffmpeg");
        service = new UploadService();
        library = new VideoLibraryService(props);
    }

    private static MockMultipartFile video(String name, String body) {
        return new MockMultipartFile("file", name, "video/mp4", body.getBytes());
    }

    @Test
    @DisplayName("an upload is saved into the given folder under its own name")
    void savesIntoTheFolder() throws IOException {
        UploadRecord saved = service.save(video("game1.mp4", "abc"), videos, List.of());

        assertThat(saved.filename()).isEqualTo("game1.mp4");
        assertThat(saved.original()).isEqualTo("game1.mp4");
        assertThat(saved.sizeBytes()).isEqualTo(3);
        assertThat(saved.uploadedAt()).isNotBlank();
        assertThat(Files.readString(videos.resolve("game1.mp4"))).isEqualTo("abc");
        assertThat(library.listVideoNames()).containsExactly("game1.mp4");
    }

    @Test
    @DisplayName("uploading the same name twice keeps both")
    void sameNameTwice() {
        service.save(video("game.mov", "one"), videos, List.of());
        UploadRecord second = service.save(video("game.mov", "two"), videos, List.of());

        assertThat(second.filename()).isEqualTo("game-1.mov");
        assertThat(library.listVideoNames()).containsExactly("game-1.mov", "game.mov");
    }

    @Test
    @DisplayName("a reserved name, such as a sample video's, is not used")
    void reservedNamesAreSkipped() {
        UploadRecord saved = service.save(video("demo.mp4", "x"), videos, List.of("demo.mp4", "demo-1.mp4"));

        assertThat(saved.filename()).isEqualTo("demo-2.mp4");
    }

    @Test
    @DisplayName("paths and odd characters are stripped from the name")
    void namesAreMadeSafe() {
        assertThat(UploadService.safeName("C:\\Users\\me\\My Clip (2).MP4")).isEqualTo("My_Clip__2_.MP4");
        assertThat(UploadService.safeName("../../etc/passwd.mp4")).isEqualTo("passwd.mp4");
        assertThat(UploadService.safeName("..hidden.mp4")).isEqualTo("hidden.mp4");
        assertThat(UploadService.safeName("")).isEqualTo("upload");

        UploadRecord saved = service.save(video("../../escape.mp4", "x"), videos, List.of());
        assertThat(saved.filename()).isEqualTo("escape.mp4");
        assertThat(Files.exists(videos.resolve("escape.mp4"))).isTrue();
    }

    @Test
    @DisplayName("a file that is not a video, or is empty, is a 400 and nothing is written")
    void refusals() throws IOException {
        assertThatThrownBy(() -> service.save(video("notes.txt", "hi"), videos, List.of()))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Only video files");
        assertThatThrownBy(() -> service.save(video("empty.mp4", ""), videos, List.of()))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Choose a video");
        assertThatThrownBy(() -> service.save(null, videos, List.of()))
                .isInstanceOf(ApiException.class);

        try (var files = Files.list(videos)) {
            assertThat(files.toList()).isEmpty();
        }
    }
}
