package io.github.jaronie.centroidServer.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import io.github.jaronie.centroidServer.storage.SessionStorage;

/** GET /api/results/{name}: the CSV for the owning session, a 404 for anyone else. */
@Import(WebSliceTestConfig.class)
@WebMvcTest(ResultsController.class)
class ResultsControllerTest {

    @TempDir
    Path tmp;

    @Autowired
    MockMvc mvc;

    @MockitoBean
    SessionStorage storage;

    @Test
    @DisplayName("the session's own CSV is served as text/csv")
    void servesOwnResult() throws Exception {
        Path csv = Files.writeString(tmp.resolve("clip.mp4.csv"), "seconds,x,y\n0.000,1,2\n");
        given(storage.result(any(), eq("clip.mp4.csv"))).willReturn(Optional.of(csv));

        mvc.perform(get("/api/results/clip.mp4.csv"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string("seconds,x,y\n0.000,1,2\n"));
    }

    @Test
    @DisplayName("a CSV this session did not produce is a 404")
    void othersAre404() throws Exception {
        given(storage.result(any(), eq("theirs.mp4.csv"))).willReturn(Optional.empty());

        mvc.perform(get("/api/results/theirs.mp4.csv"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Result not found"));
    }
}
