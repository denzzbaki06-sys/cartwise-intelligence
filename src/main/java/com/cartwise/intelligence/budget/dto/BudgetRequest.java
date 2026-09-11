package com.cartwise.intelligence.budget.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record BudgetRequest(

        @NotNull
        Integer year,

        @NotNull
        @Min(1)
        @Max(12)
        Integer month,

        @NotNull
        @DecimalMin("0.0")
        BigDecimal amount,

        @NotBlank
        String currency
) {
}