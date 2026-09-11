package com.cartwise.intelligence.dashboard;

import com.cartwise.intelligence.budget.MonthlyBudget;
import com.cartwise.intelligence.budget.MonthlyBudgetRepository;
import com.cartwise.intelligence.dashboard.dto.DashboardSummaryResponse;
import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.purchase.Purchase;
import com.cartwise.intelligence.purchase.PurchaseRepository;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.WardrobeItem;
import com.cartwise.intelligence.wardrobe.WardrobeItemRepository;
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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private WardrobeItemRepository wardrobeItemRepository;

    @Mock
    private WishlistItemRepository wishlistItemRepository;

    @Mock
    private PurchaseRepository purchaseRepository;

    @Mock
    private MonthlyBudgetRepository monthlyBudgetRepository;

    @InjectMocks
    private DashboardService dashboardService;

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
    }

    @Test
    void shouldReturnDashboardSummary() {

        WardrobeItem blazer =
                mock(WardrobeItem.class);

        WardrobeItem shirt =
                mock(WardrobeItem.class);

        when(
                blazer.getName()
        ).thenReturn(
                "Black Oversize Blazer"
        );

        when(
                blazer.getWearCount()
        ).thenReturn(
                5
        );

        when(
                shirt.getName()
        ).thenReturn(
                "White Basic T-Shirt"
        );

        when(
                shirt.getWearCount()
        ).thenReturn(
                1
        );

        when(
                wardrobeItemRepository
                        .findAllByUserId(1L)
        ).thenReturn(
                List.of(
                        blazer,
                        shirt
                )
        );

        when(
                wishlistItemRepository
                        .findAllByUserId(1L)
        ).thenReturn(
                List.of(
                        mock(
                                com.cartwise.intelligence.wishlist.WishlistItem.class
                        )
                )
        );

        Purchase bag =
                mock(Purchase.class);

        Purchase top =
                mock(Purchase.class);

        when(
                bag.getPrice()
        ).thenReturn(
                new BigDecimal("1499.90")
        );

        when(
                bag.getCategory()
        ).thenReturn(
                ProductCategory.BAG
        );

        when(
                top.getPrice()
        ).thenReturn(
                new BigDecimal("899.90")
        );

        when(
                top.getCategory()
        ).thenReturn(
                ProductCategory.TOP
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
                        bag,
                        top
                )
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

        DashboardSummaryResponse response =
                dashboardService.getSummary(
                        "deniz@test.com"
                );

        assertEquals(
                2,
                response.wardrobeItemCount()
        );

        assertEquals(
                1,
                response.wishlistItemCount()
        );

        assertEquals(
                2,
                response.purchaseCount()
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
                new BigDecimal("40.00"),
                response.budgetUsagePercentage()
        );

        assertEquals(
                "HEALTHY",
                response.budgetHealth()
        );

        assertEquals(
                "BAG",
                response.topSpendingCategory()
        );

        assertEquals(
                new BigDecimal("1499.90"),
                response.topCategoryAmount()
        );

        assertEquals(
                "Black Oversize Blazer",
                response.mostWornItem()
        );

        assertEquals(
                "White Basic T-Shirt",
                response.leastWornItem()
        );
    }
}