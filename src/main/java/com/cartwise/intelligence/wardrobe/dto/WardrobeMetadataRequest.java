package com.cartwise.intelligence.wardrobe.dto;

import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.wardrobe.Season;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Full replacement of editable metadata only. Photos and wear history use their own routes. */
public record WardrobeMetadataRequest(
        @NotBlank @Size(max = 200) String name,
        @Size(max = 100) String brand,
        @NotNull ProductCategory category,
        @Size(max = 100) String color,
        @Size(max = 50) String size,
        @NotNull Season season,
        @DecimalMin("0.0") @Digits(integer = 10, fraction = 2) BigDecimal purchasePrice,
        @Pattern(regexp = "[A-Za-z]{3}") String currency,
        LocalDate purchaseDate
) {
    @AssertTrue(message = "Provide purchase price and currency together")
    public boolean isPriceCurrencyComplete() {
        return (purchasePrice == null) == (currency == null);
    }
}
