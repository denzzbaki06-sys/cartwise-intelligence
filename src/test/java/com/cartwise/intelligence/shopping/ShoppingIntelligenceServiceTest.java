package com.cartwise.intelligence.shopping;

import com.cartwise.intelligence.budget.MonthlyBudget;
import com.cartwise.intelligence.budget.MonthlyBudgetRepository;
import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.purchase.Purchase;
import com.cartwise.intelligence.purchase.PurchaseRepository;
import com.cartwise.intelligence.shopping.dto.ShoppingAnalysisRequest;
import com.cartwise.intelligence.shopping.dto.ShoppingAnalysisResponse;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.WardrobeItemRepository;
import com.cartwise.intelligence.wishlist.WishlistItem;
import com.cartwise.intelligence.wishlist.WishlistItemRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ShoppingIntelligenceServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private WardrobeItemRepository wardrobeItemRepository;

    @Mock
    private MonthlyBudgetRepository monthlyBudgetRepository;

    @Mock
    private WishlistItemRepository wishlistItemRepository;

    @Mock
    private PurchaseRepository purchaseRepository;

    @InjectMocks
    private ShoppingIntelligenceService shoppingIntelligenceService;

    private User user;

    @BeforeEach
    void setUp() {

        user = mock(User.class);

        when(user.getId())
                .thenReturn(1L);

        when(
                userRepository.findByEmail(
                        "deniz@test.com"
                )
        ).thenReturn(
                Optional.of(user)
        );

        when(
                wardrobeItemRepository
                        .findAllByUserId(1L)
        ).thenReturn(
                List.of()
        );
    }

    @Test
    void shouldWaitForPriceDropWhenWishlistTargetIsNotReached() {

        ShoppingAnalysisRequest request =
                new ShoppingAnalysisRequest(
                        "Beige Trench Coat",
                        "Mango",
                        ProductCategory.OUTERWEAR,
                        "Beige",
                        new BigDecimal("3299.90"),
                        "TRY"
                );

        MonthlyBudget budget =
                mock(MonthlyBudget.class);

        when(
                budget.getAmount()
        ).thenReturn(
                new BigDecimal("6000.00")
        );

        when(
                monthlyBudgetRepository
                        .findByUserIdAndYearAndMonth(
                                eq(1L),
                                anyInt(),
                                anyInt()
                        )
        ).thenReturn(
                Optional.of(budget)
        );

        Purchase firstPurchase =
                mock(Purchase.class);

        Purchase secondPurchase =
                mock(Purchase.class);

        when(
                firstPurchase.getPrice()
        ).thenReturn(
                new BigDecimal("1499.90")
        );

        when(
                secondPurchase.getPrice()
        ).thenReturn(
                new BigDecimal("899.90")
        );

        when(
                purchaseRepository
                        .findAllByUserIdAndPurchasedAtBetween(
                                eq(1L),
                                any(LocalDate.class),
                                any(LocalDate.class)
                        )
        ).thenReturn(
                List.of(
                        firstPurchase,
                        secondPurchase
                )
        );

        WishlistItem wishlistItem =
                mock(WishlistItem.class);

        when(
                wishlistItem.getName()
        ).thenReturn(
                "Beige Trench Coat"
        );

        when(
                wishlistItem.getBrand()
        ).thenReturn(
                "Mango"
        );

        when(
                wishlistItem.getCategory()
        ).thenReturn(
                ProductCategory.OUTERWEAR
        );

        when(
                wishlistItem.getTargetPrice()
        ).thenReturn(
                new BigDecimal("2500.00")
        );

        when(
                wishlistItemRepository
                        .findAllByUserId(1L)
        ).thenReturn(
                List.of(wishlistItem)
        );

        ShoppingAnalysisResponse response =
                shoppingIntelligenceService.analyze(
                        "deniz@test.com",
                        request
                );

        assertEquals(
                "WAIT_FOR_PRICE_DROP",
                response.recommendation()
        );

        assertTrue(
                response.wishlistItem()
        );

        assertFalse(
                response.targetPriceReached()
        );

        assertEquals(
                new BigDecimal("2500.00"),
                response.wishlistTargetPrice()
        );

        assertEquals(
                new BigDecimal("6000.00"),
                response.monthlyBudget()
        );

        assertEquals(
                new BigDecimal("2399.80"),
                response.monthlySpent()
        );

        assertEquals(
                new BigDecimal("3600.20"),
                response.remainingBudget()
        );

        assertEquals(
                new BigDecimal("300.30"),
                response.projectedRemainingBudget()
        );

        assertTrue(
                response.reasons().contains(
                        "The current price is still above your wishlist target price"
                )
        );
    }

    @Test
    void shouldSkipWhenPurchaseExceedsRemainingBudget() {

        ShoppingAnalysisRequest request =
                new ShoppingAnalysisRequest(
                        "Premium Jacket",
                        "Test Brand",
                        ProductCategory.OUTERWEAR,
                        "Black",
                        new BigDecimal("1500.00"),
                        "TRY"
                );

        MonthlyBudget budget =
                mock(MonthlyBudget.class);

        when(
                budget.getAmount()
        ).thenReturn(
                new BigDecimal("6000.00")
        );

        when(
                monthlyBudgetRepository
                        .findByUserIdAndYearAndMonth(
                                eq(1L),
                                anyInt(),
                                anyInt()
                        )
        ).thenReturn(
                Optional.of(budget)
        );

        Purchase purchase =
                mock(Purchase.class);

        when(
                purchase.getPrice()
        ).thenReturn(
                new BigDecimal("5000.00")
        );

        when(
                purchaseRepository
                        .findAllByUserIdAndPurchasedAtBetween(
                                eq(1L),
                                any(LocalDate.class),
                                any(LocalDate.class)
                        )
        ).thenReturn(
                List.of(purchase)
        );

        when(
                wishlistItemRepository
                        .findAllByUserId(1L)
        ).thenReturn(
                List.of()
        );

        ShoppingAnalysisResponse response =
                shoppingIntelligenceService.analyze(
                        "deniz@test.com",
                        request
                );

        assertEquals(
                "SKIP",
                response.recommendation()
        );

        assertEquals(
                new BigDecimal("5000.00"),
                response.monthlySpent()
        );

        assertEquals(
                new BigDecimal("1000.00"),
                response.remainingBudget()
        );

        assertEquals(
                new BigDecimal("-500.00"),
                response.projectedRemainingBudget()
        );

        assertTrue(
                response.reasons().contains(
                        "This purchase would exceed your remaining monthly budget"
                )
        );
    }

    @Test
    void shouldBuyNowWhenWishlistTargetIsReachedAndBudgetIsHealthy() {

        ShoppingAnalysisRequest request =
                new ShoppingAnalysisRequest(
                        "White Sneakers",
                        "Nike",
                        ProductCategory.SHOES,
                        "White",
                        new BigDecimal("900.00"),
                        "TRY"
                );

        MonthlyBudget budget =
                mock(MonthlyBudget.class);

        when(
                budget.getAmount()
        ).thenReturn(
                new BigDecimal("6000.00")
        );

        when(
                monthlyBudgetRepository
                        .findByUserIdAndYearAndMonth(
                                eq(1L),
                                anyInt(),
                                anyInt()
                        )
        ).thenReturn(
                Optional.of(budget)
        );

        when(
                purchaseRepository
                        .findAllByUserIdAndPurchasedAtBetween(
                                eq(1L),
                                any(LocalDate.class),
                                any(LocalDate.class)
                        )
        ).thenReturn(
                List.of()
        );

        WishlistItem wishlistItem =
                mock(WishlistItem.class);

        when(
                wishlistItem.getName()
        ).thenReturn(
                "White Sneakers"
        );

        when(
                wishlistItem.getBrand()
        ).thenReturn(
                "Nike"
        );

        when(
                wishlistItem.getCategory()
        ).thenReturn(
                ProductCategory.SHOES
        );

        when(
                wishlistItem.getTargetPrice()
        ).thenReturn(
                new BigDecimal("1000.00")
        );

        when(
                wishlistItemRepository
                        .findAllByUserId(1L)
        ).thenReturn(
                List.of(wishlistItem)
        );

        ShoppingAnalysisResponse response =
                shoppingIntelligenceService.analyze(
                        "deniz@test.com",
                        request
                );

        assertEquals(
                "BUY_NOW",
                response.recommendation()
        );

        assertTrue(
                response.wishlistItem()
        );

        assertTrue(
                response.targetPriceReached()
        );

        assertEquals(
                new BigDecimal("1000.00"),
                response.wishlistTargetPrice()
        );

        assertEquals(
                new BigDecimal("0"),
                response.monthlySpent()
        );

        assertEquals(
                new BigDecimal("6000.00"),
                response.remainingBudget()
        );

        assertEquals(
                new BigDecimal("5100.00"),
                response.projectedRemainingBudget()
        );

        assertTrue(
                response.purchaseScore() >= 80
        );

        assertTrue(
                response.reasons().contains(
                        "The current price has reached your wishlist target price"
                )
        );
    }
}