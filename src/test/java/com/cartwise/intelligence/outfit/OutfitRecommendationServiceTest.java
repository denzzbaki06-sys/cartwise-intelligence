package com.cartwise.intelligence.outfit;

import com.cartwise.intelligence.outfit.dto.OutfitRecommendationResponse;
import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.Season;
import com.cartwise.intelligence.wardrobe.WardrobeItem;
import com.cartwise.intelligence.wardrobe.WardrobeItemRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OutfitRecommendationServiceTest {

    @Mock private WardrobeItemRepository wardrobeItemRepository;
    @Mock private UserRepository userRepository;
    @InjectMocks private OutfitRecommendationService service;

    @BeforeEach
    void setUp() {
        User user = mock(User.class);
        when(user.getId()).thenReturn(1L);
        when(userRepository.findByEmail("deniz@test.com")).thenReturn(Optional.of(user));
    }

    @Test
    void shouldReturnExplainableTopRecommendation() {
        WardrobeItem top = item(ProductCategory.TOP, "black", Season.SUMMER, 0, "300");
        WardrobeItem bottom = item(ProductCategory.BOTTOM, "cream", Season.SUMMER, 1, "400");
        WardrobeItem shoes = item(ProductCategory.SHOES, "white", Season.ALL_SEASON, 2, "500");
        when(wardrobeItemRepository.findAllByUserIdAndSeasonIn(
                1L, List.of(Season.SUMMER, Season.ALL_SEASON)
        )).thenReturn(List.of(top, bottom, shoes));

        OutfitRecommendationResponse response = service.recommend(
                "deniz@test.com", Season.SUMMER, Occasion.CASUAL
        );

        assertEquals(3, response.items().size());
        assertEquals(response.score(), response.scoreBreakdown().total());
        assertEquals(20, response.scoreBreakdown().categoryCompleteness());
        assertTrue(response.score() > 0 && response.score() <= 100);
        assertTrue(response.reasons().stream().anyMatch(reason -> reason.contains("Season compatibility")));
    }

    @Test
    void shouldBuildDressBasedOutfit() {
        WardrobeItem dress = item(ProductCategory.DRESS, "navy", Season.WINTER, 3, "900");
        WardrobeItem shoes = item(ProductCategory.SHOES, "black", Season.WINTER, 4, "700");
        when(wardrobeItemRepository.findAllByUserIdAndSeasonIn(
                1L, List.of(Season.WINTER, Season.ALL_SEASON)
        )).thenReturn(List.of(dress, shoes));

        OutfitRecommendationResponse response = service.recommend(
                "deniz@test.com", Season.WINTER, Occasion.DATE
        );

        assertEquals(2, response.items().size());
        assertEquals(20, response.scoreBreakdown().categoryCompleteness());
        assertTrue(response.scoreBreakdown().colorCompatibility() >= 13);
    }

    private WardrobeItem item(
            ProductCategory category, String color, Season season, int wears, String price
    ) {
        WardrobeItem item = mock(WardrobeItem.class);
        when(item.getCategory()).thenReturn(category);
        when(item.getColor()).thenReturn(color);
        when(item.getSeason()).thenReturn(season);
        when(item.getWearCount()).thenReturn(wears);
        when(item.getPurchasePrice()).thenReturn(new BigDecimal(price));
        return item;
    }
}
