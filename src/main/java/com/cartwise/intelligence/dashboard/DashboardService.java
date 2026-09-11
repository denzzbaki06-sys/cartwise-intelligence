package com.cartwise.intelligence.dashboard;

import com.cartwise.intelligence.budget.MonthlyBudget;
import com.cartwise.intelligence.budget.MonthlyBudgetRepository;
import com.cartwise.intelligence.dashboard.dto.DashboardSummaryResponse;
import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.purchase.Purchase;
import com.cartwise.intelligence.purchase.PurchaseRepository;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.WardrobeItem;
import com.cartwise.intelligence.wardrobe.WardrobeItemRepository;
import com.cartwise.intelligence.wishlist.WishlistItem;
import com.cartwise.intelligence.wishlist.WishlistItemRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class DashboardService {

    private final UserRepository userRepository;
    private final WardrobeItemRepository wardrobeItemRepository;
    private final WishlistItemRepository wishlistItemRepository;
    private final PurchaseRepository purchaseRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;

    public DashboardService(
            UserRepository userRepository,
            WardrobeItemRepository wardrobeItemRepository,
            WishlistItemRepository wishlistItemRepository,
            PurchaseRepository purchaseRepository,
            MonthlyBudgetRepository monthlyBudgetRepository
    ) {
        this.userRepository = userRepository;
        this.wardrobeItemRepository = wardrobeItemRepository;
        this.wishlistItemRepository = wishlistItemRepository;
        this.purchaseRepository = purchaseRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary(
            String email
    ) {

        User user = userRepository
                .findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "User not found"
                        )
                );

        List<WardrobeItem> wardrobeItems =
                wardrobeItemRepository
                        .findAllByUserId(user.getId());

        List<WishlistItem> wishlistItems =
                wishlistItemRepository
                        .findAllByUserId(user.getId());

        LocalDate today = LocalDate.now();

        int year = today.getYear();
        int month = today.getMonthValue();

        YearMonth yearMonth =
                YearMonth.of(year, month);

        List<Purchase> purchases =
                purchaseRepository
                        .findAllByUserIdAndPurchasedAtBetween(
                                user.getId(),
                                yearMonth.atDay(1),
                                yearMonth.atEndOfMonth()
                        );

        BigDecimal monthlySpent =
                purchases.stream()
                        .map(Purchase::getPrice)
                        .reduce(
                                BigDecimal.ZERO,
                                BigDecimal::add
                        );

        MonthlyBudget budget =
                monthlyBudgetRepository
                        .findByUserIdAndYearAndMonth(
                                user.getId(),
                                year,
                                month
                        )
                        .orElse(null);

        BigDecimal monthlyBudget =
                budget != null
                        ? budget.getAmount()
                        : BigDecimal.ZERO;

        BigDecimal remainingBudget =
                monthlyBudget.subtract(monthlySpent);

        BigDecimal budgetUsagePercentage =
                BigDecimal.ZERO;

        if (monthlyBudget.compareTo(BigDecimal.ZERO) > 0) {

            budgetUsagePercentage =
                    monthlySpent
                            .divide(
                                    monthlyBudget,
                                    4,
                                    RoundingMode.HALF_UP
                            )
                            .multiply(
                                    BigDecimal.valueOf(100)
                            )
                            .setScale(
                                    2,
                                    RoundingMode.HALF_UP
                            );
        }

        String budgetHealth =
                calculateBudgetHealth(
                        monthlyBudget,
                        monthlySpent,
                        budgetUsagePercentage
                );

        Map<String, BigDecimal> categoryTotals =
                new HashMap<>();

        for (Purchase purchase : purchases) {

            categoryTotals.merge(
                    purchase.getCategory().name(),
                    purchase.getPrice(),
                    BigDecimal::add
            );
        }

        String topSpendingCategory =
                null;

        BigDecimal topCategoryAmount =
                BigDecimal.ZERO;

        for (
                Map.Entry<String, BigDecimal> entry
                : categoryTotals.entrySet()
        ) {

            if (
                    entry.getValue()
                            .compareTo(topCategoryAmount) > 0
            ) {

                topSpendingCategory =
                        entry.getKey();

                topCategoryAmount =
                        entry.getValue();
            }
        }

        WardrobeItem mostWorn =
                wardrobeItems.stream()
                        .max(
                                java.util.Comparator
                                        .comparingInt(
                                                WardrobeItem::getWearCount
                                        )
                        )
                        .orElse(null);

        WardrobeItem leastWorn =
                wardrobeItems.stream()
                        .min(
                                java.util.Comparator
                                        .comparingInt(
                                                WardrobeItem::getWearCount
                                        )
                        )
                        .orElse(null);

        return new DashboardSummaryResponse(

                wardrobeItems.size(),
                wishlistItems.size(),
                purchases.size(),

                monthlyBudget,
                monthlySpent,
                remainingBudget,
                budgetUsagePercentage,

                budgetHealth,

                topSpendingCategory,
                topCategoryAmount,

                mostWorn != null
                        ? mostWorn.getName()
                        : null,

                leastWorn != null
                        ? leastWorn.getName()
                        : null
        );
    }

    private String calculateBudgetHealth(
            BigDecimal monthlyBudget,
            BigDecimal monthlySpent,
            BigDecimal usage
    ) {

        if (
                monthlyBudget.compareTo(
                        BigDecimal.ZERO
                ) <= 0
        ) {
            return "NO_BUDGET";
        }

        if (
                monthlySpent.compareTo(
                        monthlyBudget
                ) > 0
        ) {
            return "EXCEEDED";
        }

        if (
                usage.compareTo(
                        BigDecimal.valueOf(90)
                ) >= 0
        ) {
            return "CRITICAL";
        }

        if (
                usage.compareTo(
                        BigDecimal.valueOf(70)
                ) >= 0
        ) {
            return "WARNING";
        }

        return "HEALTHY";
    }
}