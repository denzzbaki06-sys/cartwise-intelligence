package com.cartwise.intelligence.shopping.dto;

import com.cartwise.intelligence.product.ProductCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ShoppingAnalysisRequest(

        @NotBlank(message = "Product name is required")
        String name,

        String brand,

        @NotNull(message = "Category is required")
        ProductCategory category,

        String color,

        @NotNull(message = "Price is required")
        @DecimalMin(
                value = "0.0",
                inclusive = true,
                message = "Price cannot be negative"
        )
        BigDecimal price,

        @NotBlank(message = "Currency is required")
        String currency
) {
}