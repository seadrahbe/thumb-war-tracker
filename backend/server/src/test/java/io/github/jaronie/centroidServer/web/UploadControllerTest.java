package io.github.jaronie.centroidServer.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import io.github.jaronie.centroidServer.exception.ApiException;
import io.github.jaronie.centroidServer.model.UploadRecord;
import io.github.jaronie.centroidServer.storage.SessionSpace;
import io.github.jaronie.centroidServer.storage.SessionStorage;
import java.nio.file.Path;

/** The session half of uploading: each session lists only its own uploads, newest first. */
@Import(WebSliceTestConfig.class)
@WebMvcTest(UploadController.class)
class UploadControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    SessionStorage storage;

    private static final MockMultipartFile FILE =
            new MockMultipartFile("file", "a.mp4", "video/mp4", new byte[] { 1, 2, 3 });

    @BeforeEach
    void setUp() {
        given(storage.spaceFor(any())).willReturn(new SessionSpace("s", Path.of("/sessions/s")));
        given(storage.uploadedNames(any())).willReturn(List.of("a.mp4", "b.mp4", "other.mp4"));
    }

    private static UploadRecord record(String name) {
        return new UploadRecord(name, name, 3, "2026-12-07T09:00:00Z");
    }

    @Test
    @DisplayName("201 with the stored upload")
    void uploadIs201() throws Exception {
        given(storage.upload(any(), any())).willReturn(record("a.mp4"));

        mvc.perform(multipart("/api/uploads").file(FILE))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.filename").value("a.mp4"))
                .andExpect(jsonPath("$.sizeBytes").value(3))
                .andExpect(jsonPath("$.uploadedAt").value("2026-12-07T09:00:00Z"));
    }

    @Test
    @DisplayName("a new session has no uploads")
    void emptySession() throws Exception {
        mvc.perform(get("/api/uploads").session(new MockHttpSession()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    @DisplayName("a session lists its own uploads, newest first, and not another session's")
    void sessionsAreSeparate() throws Exception {
        MockHttpSession mine = new MockHttpSession();
        MockHttpSession theirs = new MockHttpSession();

        given(storage.upload(any(), any())).willReturn(record("a.mp4"));
        mvc.perform(multipart("/api/uploads").file(FILE).session(mine)).andExpect(status().isCreated());
        given(storage.upload(any(), any())).willReturn(record("b.mp4"));
        mvc.perform(multipart("/api/uploads").file(FILE).session(mine)).andExpect(status().isCreated());
        given(storage.upload(any(), any())).willReturn(record("other.mp4"));
        mvc.perform(multipart("/api/uploads").file(FILE).session(theirs)).andExpect(status().isCreated());

        mvc.perform(get("/api/uploads").session(mine))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].filename").value("b.mp4"))
                .andExpect(jsonPath("$[1].filename").value("a.mp4"));
        mvc.perform(get("/api/uploads").session(theirs))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].filename").value("other.mp4"));
    }

    @Test
    @DisplayName("an upload whose file is gone is left out")
    void removedVideosAreHidden() throws Exception {
        MockHttpSession session = new MockHttpSession();
        given(storage.upload(any(), any())).willReturn(record("gone.mp4"));
        mvc.perform(multipart("/api/uploads").file(FILE).session(session)).andExpect(status().isCreated());

        mvc.perform(get("/api/uploads").session(session))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    @DisplayName("a refused upload is the service's 400 and is not remembered")
    void refusedUpload() throws Exception {
        MockHttpSession session = new MockHttpSession();
        given(storage.upload(any(), any())).willThrow(ApiException.badRequest("Only video files can be uploaded."));

        mvc.perform(multipart("/api/uploads").file(FILE).session(session))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Only video files can be uploaded."));
        mvc.perform(get("/api/uploads").session(session))
                .andExpect(jsonPath("$.length()").value(0));
    }
}
