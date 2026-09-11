package com.cartwise.intelligence.analytics.dto;

import java.math.BigDecimal;
import java.util.Map;

public record WardrobeAnalyticsResponse(
        int totalItems,
        BigDecimal totalWardrobeValue,
        int totalWearCount,
        BigDecimal averageCostPerWear,
        int neverWornItems,
        Map<String, Long> categoryDistribution,
        Map<String, Long> seasonDistribution,
        ItemInsight mostWornItem,
        ItemInsight leastWornItem
) {

    public record ItemInsight(
            Long id,
            String name,
            String brand,
            int wearCount,
            BigDecimal purchasePrice,
            BigDecimal costPerWear
    ) {
    }
}