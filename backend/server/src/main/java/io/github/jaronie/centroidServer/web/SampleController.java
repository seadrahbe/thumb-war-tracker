package io.github.jaronie.centroidServer.web;

import io.github.jaronie.centroidServer.storage.SessionStorage;
import jakarta.servlet.http.HttpSession;


import io.github.jaronie.centroidServer.service.SampleService;
import io.github.jaronie.centroidServer.web.dto.SampleResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;


@RestController
public class SampleController {

    private final SampleService sampleService;
    private final SessionStorage storage;

    public SampleController(SampleService sampleService, SessionStorage storage) {
        this.sampleService = sampleService;
        this.storage = storage;
    }

    @GetMapping("/sample/{filename}")
    public SampleResponse sample(@PathVariable String filename,
                         @RequestParam int x,
                         @RequestParam int y,
                         HttpSession session) {
        return new SampleResponse(sampleService.colorAt(storage.require(session, filename), x, y));
    }
}