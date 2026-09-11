package com.cartwise.intelligence.shopping;

import com.cartwise.intelligence.shopping.dto.ShoppingAnalysisRequest;
import com.cartwise.intelligence.shopping.dto.ShoppingAnalysisResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/shopping")
public class ShoppingIntelligenceController {

    private final ShoppingIntelligenceService shoppingIntelligenceService;

    public ShoppingIntelligenceController(
            ShoppingIntelligenceService shoppingIntelligenceService
    ) {
        this.shoppingIntelligenceService =
                shoppingIntelligenceService;
    }

    @PostMapping("/analyze")
    public ResponseEntity<ShoppingAnalysisResponse> analyze(
            Authentication authentication,
            @Valid @RequestBody ShoppingAnalysisRequest request
    ) {

        return ResponseEntity.ok(
                shoppingIntelligenceService.analyze(
                        authentication.getName(),
                        request
                )
        );
    }
}