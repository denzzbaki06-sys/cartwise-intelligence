package com.cartwise.intelligence.wardrobe.dto;

import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.wardrobe.Season;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record WardrobeItemRequest(

        @NotBlank
        @Size(max = 200)
        String name,

        @Size(max = 100)
        String brand,

        @NotNull
        ProductCategory category,

        @Size(max = 100)
        String color,

        @Size(max = 50)
        String size,

        @NotNull
        Season season,

        @DecimalMin(value = "0.0")
        BigDecimal purchasePrice,

        @Size(min = 3, max = 3)
        String currency,

        LocalDate purchaseDate,

        @Size(max = 1000)
        String imageUrl
) {
}