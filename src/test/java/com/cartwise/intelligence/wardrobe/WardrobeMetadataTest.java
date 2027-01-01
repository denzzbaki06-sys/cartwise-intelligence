package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.dto.WardrobeMetadataRequest;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class WardrobeMetadataTest {
    private final WardrobeItemRepository items = mock(WardrobeItemRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final WardrobeImageStorageService storage = mock(WardrobeImageStorageService.class);
    private final WardrobeImageOwnershipRepository ownership = mock(WardrobeImageOwnershipRepository.class);
    private final WardrobeService service = new WardrobeService(items, users, storage, ownership);

    private WardrobeMetadataRequest request(BigDecimal price, String currency) {
        return new WardrobeMetadataRequest("  Synthetic coat  ", "Brand", ProductCategory.OUTERWEAR,
                "Navy", "M", Season.ALL_SEASON, price, currency, LocalDate.of(2026, 12, 1));
    }

    @Test
    void ownerCanUpdateMetadataWithoutRewritingPhotoOwnershipOrWearHistory() {
        User owner = mock(User.class);
        when(owner.getId()).thenReturn(10L);
        when(users.findByEmail("owner@example.invalid")).thenReturn(Optional.of(owner));
        String photo = "/uploads/wardrobe/01234567-89ab-cdef-0123-456789abcdef.jpg";
        WardrobeItem item = new WardrobeItem(owner, "Synthetic", null, ProductCategory.TOP,
                null, null, Season.SUMMER, null, null, null, photo);
        item.markAsWorn();
        item.markAsWorn();
        LocalDate worn = item.getLastWornAt();
        when(items.findOwnedForMutation(20L, 10L)).thenReturn(Optional.of(item));

        var result = service.updateMetadata("owner@example.invalid", 20L, request(new BigDecimal("150.00"), "eur"));

        assertEquals("Synthetic coat", result.name());
        assertEquals(ProductCategory.OUTERWEAR, result.category());
        assertEquals("EUR", result.currency());
        assertEquals(new BigDecimal("75.00"), result.costPerWear());
        assertEquals(2, result.wearCount());
        assertEquals(worn, result.lastWornAt());
        assertEquals(photo, result.imageUrl());
        assertSame(owner, item.getUser());
        verifyNoInteractions(storage, ownership);
    }

    @Test
    void anotherUserCannotUpdateOrLogWearThroughTheOwnerScopedLookup() {
        User other = mock(User.class);
        when(other.getId()).thenReturn(99L);
        when(users.findByEmail("other@example.invalid")).thenReturn(Optional.of(other));
        when(items.findOwnedForMutation(20L, 99L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class,
                () -> service.updateMetadata("other@example.invalid", 20L, request(null, null)));
        assertThrows(ResourceNotFoundException.class,
                () -> service.markAsWorn("other@example.invalid", 20L));
        verify(items, times(2)).findOwnedForMutation(20L, 99L);
        verifyNoMoreInteractions(items);
        verifyNoInteractions(storage, ownership);
    }

    @Test
    void validatesPricePrecisionAndExplicitCurrencyPair() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            assertTrue(validator.validate(request(null, null)).isEmpty());
            assertTrue(validator.validate(request(new BigDecimal("0.00"), "TRY")).isEmpty());
            assertFalse(validator.validate(request(new BigDecimal("-1"), "EUR")).isEmpty());
            assertFalse(validator.validate(request(new BigDecimal("10000000000.00"), "EUR")).isEmpty());
            assertFalse(validator.validate(request(new BigDecimal("1.234"), "EUR")).isEmpty());
            assertFalse(validator.validate(request(new BigDecimal("1"), null)).isEmpty());
            assertFalse(validator.validate(request(null, "EUR")).isEmpty());
            assertFalse(validator.validate(request(new BigDecimal("1"), "123")).isEmpty());
        }
    }
}
