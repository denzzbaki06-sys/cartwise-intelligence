package com.cartwise.intelligence.wishlist.dto;

import com.cartwise.intelligence.product.ProductCategory;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record WishlistItemResponse(
        Long id,
        String name,
        String brand,
        ProductCategory category,
        String color,
        BigDecimal targetPrice,
        BigDecimal currentPrice,
        String currency,
        boolean targetReached,
        String productUrl,
        LocalDateTime createdAt
) {
}