package com.cartwise.intelligence.purchase.dto;

import com.cartwise.intelligence.product.ProductCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PurchaseRequest(

        @NotBlank(message = "Name is required")
        String name,

        String brand,

        @NotNull(message = "Category is required")
        ProductCategory category,

        @NotNull(message = "Price is required")
        @DecimalMin(
                value = "0.01",
                message = "Price must be greater than zero"
        )
        BigDecimal price,

        @NotBlank(message = "Currency is required")
        String currency,

        LocalDate purchasedAt

) {
}