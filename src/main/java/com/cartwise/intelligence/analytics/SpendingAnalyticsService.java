package com.cartwise.intelligence.analytics;

import com.cartwise.intelligence.analytics.dto.SpendingAnalyticsResponse;
import com.cartwise.intelligence.budget.MonthlyBudget;
import com.cartwise.intelligence.budget.MonthlyBudgetRepository;
import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.purchase.Purchase;
import com.cartwise.intelligence.purchase.PurchaseRepository;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SpendingAnalyticsService {

    private final UserRepository userRepository;
    private final PurchaseRepository purchaseRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;

    public SpendingAnalyticsService(
            UserRepository userRepository,
            PurchaseRepository purchaseRepository,
            MonthlyBudgetRepository monthlyBudgetRepository
    ) {
        this.userRepository = userRepository;
        this.purchaseRepository = purchaseRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
    }

    @Transactional(readOnly = true)
    public SpendingAnalyticsResponse getMonthlyAnalytics(
            String email,
            int year,
            int month
    ) {

        User user = userRepository
                .findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "User not found"
                        )
                );

        YearMonth yearMonth =
                YearMonth.of(year, month);

        List<Purchase> purchases =
                purchaseRepository
                        .findAllByUserIdAndPurchasedAtBetween(
                                user.getId(),
                                yearMonth.atDay(1),
                                yearMonth.atEndOfMonth()
                        );

        BigDecimal totalSpent =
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
                monthlyBudget.subtract(totalSpent);

        BigDecimal budgetUsagePercentage =
                BigDecimal.ZERO;

        if (monthlyBudget.compareTo(BigDecimal.ZERO) > 0) {

            budgetUsagePercentage =
                    totalSpent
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

        Map<String, BigDecimal> categorySpending =
                new LinkedHashMap<>();

        for (Purchase purchase : purchases) {

            String category =
                    purchase.getCategory().name();

            categorySpending.merge(
                    category,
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
                : categorySpending.entrySet()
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

        String budgetHealth =
                calculateBudgetHealth(
                        monthlyBudget,
                        totalSpent,
                        budgetUsagePercentage
                );

        return new SpendingAnalyticsResponse(
                year,
                month,
                monthlyBudget,
                totalSpent,
                remainingBudget,
                budgetUsagePercentage,
                purchases.size(),
                budgetHealth,
                topSpendingCategory,
                topCategoryAmount,
                categorySpending
        );
    }

    private String calculateBudgetHealth(
            BigDecimal monthlyBudget,
            BigDecimal totalSpent,
            BigDecimal usagePercentage
    ) {

        if (
                monthlyBudget.compareTo(
                        BigDecimal.ZERO
                ) <= 0
        ) {
            return "NO_BUDGET";
        }

        if (
                totalSpent.compareTo(
                        monthlyBudget
                ) > 0
        ) {
            return "EXCEEDED";
        }

        if (
                usagePercentage.compareTo(
                        BigDecimal.valueOf(90)
                ) >= 0
        ) {
            return "CRITICAL";
        }

        if (
                usagePercentage.compareTo(
                        BigDecimal.valueOf(70)
                ) >= 0
        ) {
            return "WARNING";
        }

        return "HEALTHY";
    }
}