package com.cartwise.intelligence.purchase.dto;

import java.math.BigDecimal;

public record MonthlySpendingResponse(

        int year,
        int month,
        BigDecimal totalSpent,
        int purchaseCount,
        String currency

) {
}