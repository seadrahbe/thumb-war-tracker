package io.github.jaronie.centroidServer.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Path;
import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.service.ThumbnailService;
import io.github.jaronie.centroidServer.storage.ResolvedVideo;
import io.github.jaronie.centroidServer.storage.SessionStorage;

@Import(WebSliceTestConfig.class)
@WebMvcTest(ThumbnailController.class)
class ThumbnailControllerTest {

    private static final ResolvedVideo CLIP = new ResolvedVideo("clip.mp4",
            Path.of("/videos/clip.mp4"), Path.of("/thumbs/clip.mp4.jpg"),
            Path.of("/sessions/s/results/clip.mp4.csv"), "/api/results/clip.mp4.csv", "s", false);

    @Autowired
    MockMvc mvc;

    @MockitoBean
    ThumbnailService thumbnails;
    @MockitoBean
    SessionStorage storage;

    @Test
    @DisplayName("200 with image/jpeg and the raw bytes")
    void returnsJpegBytes() throws Exception {
        byte[] jpeg = { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x01, 0x02 };
        given(storage.find(any(), eq("clip.mp4"))).willReturn(Optional.of(CLIP));
        given(thumbnails.thumbnailFor(CLIP)).willReturn(jpeg);

        mvc.perform(get("/thumbnail/clip.mp4"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_JPEG))
                .andExpect(content().bytes(jpeg));
    }

    @Test
    @DisplayName("the full filename including its extension reaches the lookup")
    void pathVariableKeepsTheExtension() throws Exception {
        // Spring used to truncate a path variable at the last dot, so this
        // would have arrived as "clip". That was removed in Spring 6; this test
        // pins the behaviour so an upgrade cannot regress it silently.
        given(storage.find(any(), eq("clip.mp4"))).willReturn(Optional.of(CLIP));
        given(thumbnails.thumbnailFor(CLIP)).willReturn(new byte[] { 1 });

        mvc.perform(get("/thumbnail/clip.mp4")).andExpect(status().isOk());
    }

    @Test
    @DisplayName("a name the session cannot see is a 500 with the spec's message")
    void unknownVideoIs500() throws Exception {
        given(storage.find(any(), eq("ghost.mp4"))).willReturn(Optional.empty());

        mvc.perform(get("/thumbnail/ghost.mp4"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error").value("Error generating thumbnail"));
    }

    @Test
    @DisplayName("a service failure becomes 500 with the spec's message")
    void failureBecomes500() throws Exception {
        given(storage.find(any(), eq("clip.mp4"))).willReturn(Optional.of(CLIP));
        given(thumbnails.thumbnailFor(CLIP))
                .willThrow(ApiException.serverError("Error generating thumbnail"));

        mvc.perform(get("/thumbnail/clip.mp4"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error").value("Error generating thumbnail"));
    }
}
