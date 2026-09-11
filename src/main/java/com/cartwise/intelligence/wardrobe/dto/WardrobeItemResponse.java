package com.cartwise.intelligence.wardrobe.dto;

import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.wardrobe.Season;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record WardrobeItemResponse(
        Long id,
        String name,
        String brand,
        ProductCategory category,
        String color,
        String size,
        Season season,
        BigDecimal purchasePrice,
        String currency,
        LocalDate purchaseDate,
        Integer wearCount,
        LocalDate lastWornAt,
        BigDecimal costPerWear,
        String imageUrl,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}