package com.cartwise.intelligence.outfit;

import com.cartwise.intelligence.outfit.dto.OutfitRecommendationRequest;
import com.cartwise.intelligence.outfit.dto.OutfitRecommendationResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/outfits")
public class OutfitRecommendationController {

    private final OutfitRecommendationService recommendationService;

    public OutfitRecommendationController(
            OutfitRecommendationService recommendationService
    ) {
        this.recommendationService = recommendationService;
    }

    @PostMapping("/recommend")
    public ResponseEntity<OutfitRecommendationResponse> recommend(
            Authentication authentication,
            @Valid @RequestBody OutfitRecommendationRequest request
    ) {

        return ResponseEntity.ok(
                recommendationService.recommend(
                        authentication.getName(),
                        request.season(),
                        request.occasion()
                )
        );
    }
}
