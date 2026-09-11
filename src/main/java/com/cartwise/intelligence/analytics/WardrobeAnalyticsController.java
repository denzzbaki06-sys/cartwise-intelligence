package com.cartwise.intelligence.analytics;

import com.cartwise.intelligence.analytics.dto.WardrobeAnalyticsResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analytics")
public class WardrobeAnalyticsController {

    private final WardrobeAnalyticsService analyticsService;

    public WardrobeAnalyticsController(
            WardrobeAnalyticsService analyticsService
    ) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/wardrobe")
    public ResponseEntity<WardrobeAnalyticsResponse> getWardrobeAnalytics(
            Authentication authentication
    ) {

        return ResponseEntity.ok(
                analyticsService.getAnalytics(
                        authentication.getName()
                )
        );
    }
}