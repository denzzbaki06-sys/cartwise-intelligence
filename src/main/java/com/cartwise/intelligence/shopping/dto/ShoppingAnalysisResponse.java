package com.cartwise.intelligence.shopping.dto;

import java.math.BigDecimal;
import java.util.List;

public record ShoppingAnalysisResponse(

        int purchaseScore,
        String recommendation,

        int sameCategoryItems,
        int sameColorItems,
        int compatibleWardrobeItems,

        BigDecimal monthlyBudget,
        BigDecimal monthlySpent,
        BigDecimal remainingBudget,

        BigDecimal budgetUsagePercentage,
        BigDecimal projectedRemainingBudget,

        boolean wishlistItem,
        BigDecimal wishlistTargetPrice,
        boolean targetPriceReached,

        List<String> reasons

) {
}