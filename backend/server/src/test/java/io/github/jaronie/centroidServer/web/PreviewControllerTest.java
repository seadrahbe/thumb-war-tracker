package io.github.jaronie.centroidServer.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.service.PreviewService;
import io.github.jaronie.centroidServer.storage.ResolvedVideo;
import io.github.jaronie.centroidServer.storage.SessionStorage;
import java.nio.file.Path;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The HTTP contract of GET /preview/{filename}: what reaches the processor,
 * the status for each kind of failure, and that nothing runs on a bad request.
 */
@Import(WebSliceTestConfig.class)
@WebMvcTest(PreviewController.class)
class PreviewControllerTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private static final ResolvedVideo CLIP = new ResolvedVideo("clip.mp4",
            Path.of("/videos/clip.mp4"), Path.of("/thumbs/clip.mp4.jpg"),
            Path.of("/sessions/space-1/results/clip.mp4.csv"), "/api/results/clip.mp4.csv",
            "space-1", false);

    @Autowired
    MockMvc mvc;

    @MockitoBean
    SessionStorage storage;
    @MockitoBean
    PreviewService previews;

    @BeforeEach
    void setUp() {
        given(storage.require(any(), eq("clip.mp4"))).willReturn(CLIP);
    }

    private static JsonNode json(String text) {
        return JSON.readTree(text);
    }

    // ---------- the happy path ----------

    @Test
    @DisplayName("200 with the processor's JSON, a found tip and a covered one")
    void returnsTheTips() throws Exception {
        given(previews.preview(CLIP, "210,215", "430,200", 0)).willReturn(json(
                "{\"frame\":0,\"seconds\":0.000,\"merged\":true,"
                        + "\"p1\":{\"found\":true,\"x\":304,\"y\":163,\"src\":\"MERGED\"},"
                        + "\"p2\":{\"found\":false,\"src\":\"MISSING\"}}"));

        mvc.perform(get("/preview/clip.mp4").param("p1Seed", "210,215").param("p2Seed", "430,200"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.frame").value(0))
                .andExpect(jsonPath("$.merged").value(true))
                .andExpect(jsonPath("$.p1.found").value(true))
                .andExpect(jsonPath("$.p1.x").value(304))
                .andExpect(jsonPath("$.p1.src").value("MERGED"))
                .andExpect(jsonPath("$.p2.found").value(false))
                .andExpect(jsonPath("$.p2.src").value("MISSING"));

        // The session's folder is held while the processor reads the video.
        verify(storage).acquire("space-1");
        verify(storage).release("space-1");
    }

    @Test
    @DisplayName("frame is passed through when given")
    void framePassedThrough() throws Exception {
        given(previews.preview(CLIP, "1,2", "3,4", 450)).willReturn(json(
                "{\"frame\":450,\"seconds\":15.000,\"merged\":false,"
                        + "\"p1\":{\"found\":false,\"src\":\"MISSING\"},"
                        + "\"p2\":{\"found\":false,\"src\":\"MISSING\"}}"));

        mvc.perform(get("/preview/clip.mp4")
                        .param("p1Seed", "1,2").param("p2Seed", "3,4").param("frame", "450"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.frame").value(450));
    }

    // ---------- failures ----------

    @Test
    @DisplayName("a frame the tracker could not produce is 422 with the processor's {frame, error}")
    void trackerErrorIs422() throws Exception {
        given(previews.preview(CLIP, "1,2", "3,4", 99)).willReturn(json(
                "{\"frame\":99,\"error\":\"video has no frame 99\"}"));

        mvc.perform(get("/preview/clip.mp4")
                        .param("p1Seed", "1,2").param("p2Seed", "3,4").param("frame", "99"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.frame").value(99))
                .andExpect(jsonPath("$.error").value("video has no frame 99"));
    }

    @Test
    @DisplayName("a processor failure is 500 with {error}")
    void processorFailureIs500() throws Exception {
        given(previews.preview(CLIP, "1,2", "3,4", 0))
                .willThrow(ApiException.serverError("Error previewing frame"));

        mvc.perform(get("/preview/clip.mp4").param("p1Seed", "1,2").param("p2Seed", "3,4"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error").value("Error previewing frame"));
    }

    // ---------- bad requests: 400, and the processor never runs ----------

    @Test
    @DisplayName("both seeds are required")
    void seedsRequired() throws Exception {
        mvc.perform(get("/preview/clip.mp4").param("p1Seed", "1,2"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("p1Seed and p2Seed are required."));
        mvc.perform(get("/preview/clip.mp4"))
                .andExpect(status().isBadRequest());
        verify(previews, never()).preview(any(ResolvedVideo.class), anyString(), anyString(), anyInt());
    }

    @Test
    @DisplayName("a malformed seed gets the same message as on POST /process")
    void malformedSeed() throws Exception {
        mvc.perform(get("/preview/clip.mp4").param("p1Seed", "1;2").param("p2Seed", "3,4"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("p1Seed must be X,Y in video pixels, such as 146,1028."));
        verify(previews, never()).preview(any(ResolvedVideo.class), anyString(), anyString(), anyInt());
    }

    @Test
    @DisplayName("frame must be a whole number, zero or more")
    void badFrame() throws Exception {
        mvc.perform(get("/preview/clip.mp4")
                        .param("p1Seed", "1,2").param("p2Seed", "3,4").param("frame", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("frame must be an integer."));
        mvc.perform(get("/preview/clip.mp4")
                        .param("p1Seed", "1,2").param("p2Seed", "3,4").param("frame", "-1"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("frame must be zero or greater."));
        verify(previews, never()).preview(any(ResolvedVideo.class), anyString(), anyString(), anyInt());
    }

    @Test
    @DisplayName("a filename not in the library is rejected")
    void unknownVideo() throws Exception {
        given(storage.require(any(), eq("ghost.mp4")))
                .willThrow(ApiException.badRequest("Unknown video: ghost.mp4"));

        mvc.perform(get("/preview/ghost.mp4").param("p1Seed", "1,2").param("p2Seed", "3,4"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Unknown video: ghost.mp4"));
        verify(previews, never()).preview(any(ResolvedVideo.class), anyString(), anyString(), anyInt());
    }
}
