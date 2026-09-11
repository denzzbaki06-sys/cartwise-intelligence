package com.cartwise.intelligence.product.dto;

import com.cartwise.intelligence.product.ProductCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProductRequest(

        @NotBlank(message = "Product name is required")
        @Size(max = 200, message = "Product name must be at most 200 characters")
        String name,

        @Size(max = 100, message = "Brand must be at most 100 characters")
        String brand,

        @NotNull(message = "Category is required")
        ProductCategory category,

        @Size(max = 100, message = "Color must be at most 100 characters")
        String color,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.0", inclusive = true,
                message = "Price cannot be negative")
        BigDecimal currentPrice,

        @NotBlank(message = "Currency is required")
        @Size(min = 3, max = 3,
                message = "Currency must contain 3 characters")
        String currency,

        @Size(max = 1000, message = "Image URL is too long")
        String imageUrl
) {
}