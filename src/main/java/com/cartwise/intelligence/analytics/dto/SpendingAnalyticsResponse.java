package com.cartwise.intelligence.analytics.dto;

import java.math.BigDecimal;
import java.util.Map;

public record SpendingAnalyticsResponse(

        int year,
        int month,

        BigDecimal monthlyBudget,
        BigDecimal totalSpent,
        BigDecimal remainingBudget,
        BigDecimal budgetUsagePercentage,

        int purchaseCount,

        String budgetHealth,

        String topSpendingCategory,
        BigDecimal topCategoryAmount,

        Map<String, BigDecimal> categorySpending

) {
}