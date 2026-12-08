package io.github.jaronie.centroidServer.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import io.github.jaronie.centroidServer.storage.ResolvedVideo;
import io.github.jaronie.centroidServer.storage.SessionStorage;

/** GET /api/media/{filename}: the video for the player, with seeking. */
@Import(WebSliceTestConfig.class)
@WebMvcTest(MediaController.class)
class MediaControllerTest {

    @TempDir
    Path tmp;

    @Autowired
    MockMvc mvc;

    @MockitoBean
    SessionStorage storage;

    @BeforeEach
    void setUp() throws Exception {
        Path file = Files.writeString(tmp.resolve("clip.mov"), "0123456789");
        ResolvedVideo clip = new ResolvedVideo("clip.mov", file, tmp.resolve("t.jpg"),
                tmp.resolve("r.csv"), "/api/results/clip.mov.csv", "s", true);
        given(storage.find(any(), eq("clip.mov"))).willReturn(Optional.of(clip));
        given(storage.find(any(), eq("theirs.mp4"))).willReturn(Optional.empty());
    }

    @Test
    @DisplayName("the whole file, typed so browsers will play it")
    void wholeFile() throws Exception {
        mvc.perform(get("/api/media/clip.mov"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("video/mp4"))
                .andExpect(header().string("Accept-Ranges", "bytes"))
                .andExpect(content().string("0123456789"));
    }

    @Test
    @DisplayName("a Range request gets 206 and just those bytes, so the player can seek")
    void rangeRequest() throws Exception {
        mvc.perform(get("/api/media/clip.mov").header("Range", "bytes=2-5"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string("Content-Range", "bytes 2-5/10"))
                .andExpect(content().string("2345"));
    }

    @Test
    @DisplayName("a video this session cannot see is a 404")
    void othersAre404() throws Exception {
        mvc.perform(get("/api/media/theirs.mp4"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Video not found"));
    }

    @Test
    @DisplayName("types by extension")
    void types() {
        assertThat(MediaController.typeOf("a.MP4").toString()).isEqualTo("video/mp4");
        assertThat(MediaController.typeOf("a.webm").toString()).isEqualTo("video/webm");
        assertThat(MediaController.typeOf("a.mkv").toString()).isEqualTo("video/x-matroska");
    }
}
