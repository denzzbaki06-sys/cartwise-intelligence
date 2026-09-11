package com.cartwise.intelligence.product.dto;

import com.cartwise.intelligence.product.ProductCategory;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ProductResponse(
        Long id,
        String name,
        String brand,
        ProductCategory category,
        String color,
        BigDecimal currentPrice,
        String currency,
        String imageUrl,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}