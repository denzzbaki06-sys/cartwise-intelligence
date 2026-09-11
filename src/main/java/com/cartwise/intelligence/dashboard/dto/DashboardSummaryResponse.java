package com.cartwise.intelligence.dashboard.dto;

import java.math.BigDecimal;

public record DashboardSummaryResponse(

        int wardrobeItemCount,
        int wishlistItemCount,
        int purchaseCount,

        BigDecimal monthlyBudget,
        BigDecimal monthlySpent,
        BigDecimal remainingBudget,
        BigDecimal budgetUsagePercentage,

        String budgetHealth,

        String topSpendingCategory,
        BigDecimal topCategoryAmount,

        String mostWornItem,
        String leastWornItem

) {
}