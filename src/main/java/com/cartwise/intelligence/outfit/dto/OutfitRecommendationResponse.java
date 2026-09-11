package com.cartwise.intelligence.outfit.dto;

import com.cartwise.intelligence.wardrobe.dto.WardrobeItemResponse;

import java.util.List;

public record OutfitRecommendationResponse(
        int score,
        String season,
        String occasion,
        List<WardrobeItemResponse> items,
        List<String> reasons,
        OutfitScoreBreakdown scoreBreakdown
) {
}
