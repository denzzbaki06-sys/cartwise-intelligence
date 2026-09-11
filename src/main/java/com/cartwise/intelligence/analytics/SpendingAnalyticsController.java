package com.cartwise.intelligence.analytics;

import com.cartwise.intelligence.analytics.dto.SpendingAnalyticsResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/analytics/spending")
public class SpendingAnalyticsController {

    private final SpendingAnalyticsService spendingAnalyticsService;

    public SpendingAnalyticsController(
            SpendingAnalyticsService spendingAnalyticsService
    ) {
        this.spendingAnalyticsService =
                spendingAnalyticsService;
    }

    @GetMapping
    public ResponseEntity<SpendingAnalyticsResponse>
    getMonthlyAnalytics(
            Authentication authentication,
            @RequestParam int year,
            @RequestParam int month
    ) {

        return ResponseEntity.ok(
                spendingAnalyticsService
                        .getMonthlyAnalytics(
                                authentication.getName(),
                                year,
                                month
                        )
        );
    }
}