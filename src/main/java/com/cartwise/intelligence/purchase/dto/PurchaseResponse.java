package com.cartwise.intelligence.purchase.dto;

import com.cartwise.intelligence.product.ProductCategory;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record PurchaseResponse(

        Long id,
        String name,
        String brand,
        ProductCategory category,
        BigDecimal price,
        String currency,
        LocalDate purchasedAt,
        LocalDateTime createdAt

) {
}