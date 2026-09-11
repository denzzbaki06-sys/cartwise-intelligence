package com.cartwise.intelligence.outfit.dto;

import com.cartwise.intelligence.outfit.Occasion;
import com.cartwise.intelligence.wardrobe.Season;
import jakarta.validation.constraints.NotNull;

public record OutfitRecommendationRequest(

        @NotNull(message = "Season is required")
        Season season,

        @NotNull(message = "Occasion is required")
        Occasion occasion
) {
}