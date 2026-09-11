package com.cartwise.intelligence.wishlist.dto;

import com.cartwise.intelligence.product.ProductCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record WishlistItemRequest(

        @NotBlank
        String name,

        String brand,

        @NotNull
        ProductCategory category,

        String color,

        @DecimalMin("0.0")
        BigDecimal targetPrice,

        @DecimalMin("0.0")
        BigDecimal currentPrice,

        @NotBlank
        String currency,

        String productUrl
) {
}