package com.cartwise.intelligence.outfit;

import com.cartwise.intelligence.outfit.dto.OutfitRecommendationRequest;
import com.cartwise.intelligence.outfit.dto.OutfitRecommendationResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * A stylist-focused entry point for the existing explainable outfit engine.
 * It deliberately shares the established request and response DTOs so an
 * answer always remains grounded in the authenticated user's wardrobe data.
 */
@RestController
@RequestMapping("/api/stylist")
public class StylistRecommendationController {

    private final OutfitRecommendationService recommendationService;

    public StylistRecommendationController(OutfitRecommendationService recommendationService) {
        this.recommendationService = recommendationService;
    }

    @PostMapping("/recommend")
    public ResponseEntity<OutfitRecommendationResponse> recommend(
            Authentication authentication,
            @Valid @RequestBody OutfitRecommendationRequest request
    ) {
        return ResponseEntity.ok(recommendationService.recommend(
                authentication.getName(),
                request.season(),
                request.occasion()
        ));
    }
}
