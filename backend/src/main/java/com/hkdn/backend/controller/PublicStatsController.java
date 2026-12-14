package com.hkdn.backend.controller;

import com.hkdn.backend.dto.PublicStatsResponse;
import com.hkdn.backend.service.PublicStatsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/public/stats")
public class PublicStatsController {

    private final PublicStatsService stats;

    public PublicStatsController(PublicStatsService stats) {
        this.stats = stats;
    }

    @GetMapping
    public PublicStatsResponse get() {
        return stats.get();
    }
}
