package com.cartwise.intelligence.shopping;

import com.cartwise.intelligence.budget.MonthlyBudget;
import com.cartwise.intelligence.budget.MonthlyBudgetRepository;
import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.purchase.Purchase;
import com.cartwise.intelligence.purchase.PurchaseRepository;
import com.cartwise.intelligence.shopping.dto.ShoppingAnalysisRequest;
import com.cartwise.intelligence.shopping.dto.ShoppingAnalysisResponse;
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
import java.util.List;

@Service
public class ShoppingIntelligenceService {

    private static final List<String> NEUTRAL_COLORS =
            List.of(
                    "black",
                    "white",
                    "beige",
                    "gray",
                    "grey",
                    "navy",
                    "brown",
                    "cream"
            );

    private final UserRepository userRepository;
    private final WardrobeItemRepository wardrobeItemRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;
    private final WishlistItemRepository wishlistItemRepository;
    private final PurchaseRepository purchaseRepository;

    public ShoppingIntelligenceService(
            UserRepository userRepository,
            WardrobeItemRepository wardrobeItemRepository,
            MonthlyBudgetRepository monthlyBudgetRepository,
            WishlistItemRepository wishlistItemRepository,
            PurchaseRepository purchaseRepository
    ) {
        this.userRepository = userRepository;
        this.wardrobeItemRepository = wardrobeItemRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
        this.wishlistItemRepository = wishlistItemRepository;
        this.purchaseRepository = purchaseRepository;
    }

    @Transactional(readOnly = true)
    public ShoppingAnalysisResponse analyze(
            String email,
            ShoppingAnalysisRequest request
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
                        .findAllByUserId(
                                user.getId()
                        );

        List<WishlistItem> wishlistItems =
                wishlistItemRepository
                        .findAllByUserId(
                                user.getId()
                        );

        int score = 65;

        List<String> reasons =
                new java.util.ArrayList<>();

        int sameCategoryItems =
                (int) wardrobeItems
                        .stream()
                        .filter(item ->
                                item.getCategory()
                                        == request.category()
                        )
                        .count();

        int sameColorItems =
                (int) wardrobeItems
                        .stream()
                        .filter(item ->
                                sameColor(
                                        item.getColor(),
                                        request.color()
                                )
                        )
                        .count();

        int compatibleWardrobeItems =
                (int) wardrobeItems
                        .stream()
                        .filter(item ->
                                colorsCompatible(
                                        item.getColor(),
                                        request.color()
                                )
                        )
                        .count();

        if (sameCategoryItems == 0) {

            score += 15;

            reasons.add(
                    "You do not currently own an item in this category"
            );

        } else if (sameCategoryItems <= 2) {

            score += 5;

            reasons.add(
                    "You have relatively few items in this category"
            );

        } else if (sameCategoryItems >= 5) {

            score -= 20;

            reasons.add(
                    "You already own many items in this category"
            );
        }

        if (sameColorItems >= 3) {

            score -= 15;

            reasons.add(
                    "You already own several items in this color"
            );

        } else if (sameColorItems == 0) {

            score += 5;

            reasons.add(
                    "This color adds variety to your wardrobe"
            );
        }

        if (compatibleWardrobeItems >= 3) {

            score += 10;

            reasons.add(
                    "This item can match several pieces you already own"
            );

        } else if (compatibleWardrobeItems == 0) {

            score -= 10;

            reasons.add(
                    "This item may be difficult to combine with your wardrobe"
            );
        }

        LocalDate today =
                LocalDate.now();

        int year =
                today.getYear();

        int month =
                today.getMonthValue();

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

        YearMonth yearMonth =
                YearMonth.of(
                        year,
                        month
                );

        List<Purchase> monthlyPurchases =
                purchaseRepository
                        .findAllByUserIdAndPurchasedAtBetween(
                                user.getId(),
                                yearMonth.atDay(1),
                                yearMonth.atEndOfMonth()
                        );

        BigDecimal monthlySpent =
                monthlyPurchases
                        .stream()
                        .map(Purchase::getPrice)
                        .reduce(
                                BigDecimal.ZERO,
                                BigDecimal::add
                        );

        BigDecimal remainingBudget =
                monthlyBudget
                        .subtract(monthlySpent);

        if (remainingBudget.compareTo(BigDecimal.ZERO) < 0) {
            remainingBudget = BigDecimal.ZERO;
        }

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

        BigDecimal projectedRemainingBudget =
                remainingBudget
                        .subtract(
                                request.price()
                        );

        if (monthlyBudget.compareTo(BigDecimal.ZERO) > 0) {

            if (monthlySpent.compareTo(monthlyBudget) >= 0) {

                score -= 40;

                reasons.add(
                        "You have already reached or exceeded your monthly budget"
                );

            } else if (
                    request.price()
                            .compareTo(remainingBudget) > 0
            ) {

                score -= 35;

                reasons.add(
                        "This purchase would exceed your remaining monthly budget"
                );

            } else {

                BigDecimal purchaseShareOfRemaining =
                        request.price()
                                .divide(
                                        remainingBudget,
                                        4,
                                        RoundingMode.HALF_UP
                                )
                                .multiply(
                                        BigDecimal.valueOf(100)
                                );

                if (
                        purchaseShareOfRemaining
                                .compareTo(
                                        BigDecimal.valueOf(75)
                                ) >= 0
                ) {

                    score -= 25;

                    reasons.add(
                            "This purchase would consume most of your remaining monthly budget"
                    );

                } else if (
                        purchaseShareOfRemaining
                                .compareTo(
                                        BigDecimal.valueOf(50)
                                ) >= 0
                ) {

                    score -= 15;

                    reasons.add(
                            "This purchase would consume more than half of your remaining monthly budget"
                    );

                } else if (
                        purchaseShareOfRemaining
                                .compareTo(
                                        BigDecimal.valueOf(25)
                                ) >= 0
                ) {

                    score -= 5;

                    reasons.add(
                            "This purchase would use a noticeable part of your remaining monthly budget"
                    );

                } else {

                    score += 5;

                    reasons.add(
                            "This purchase fits comfortably within your remaining monthly budget"
                    );
                }
            }

        } else {

            reasons.add(
                    "No monthly budget has been configured"
            );
        }

        WishlistItem matchedWishlistItem =
                wishlistItems
                        .stream()
                        .filter(item ->
                                matchesWishlistItem(
                                        item,
                                        request
                                )
                        )
                        .findFirst()
                        .orElse(null);

        boolean wishlistItem =
                matchedWishlistItem != null;

        BigDecimal wishlistTargetPrice =
                wishlistItem
                        ? matchedWishlistItem
                        .getTargetPrice()
                        : null;

        boolean targetPriceReached =
                wishlistTargetPrice != null
                        && request.price()
                        .compareTo(
                                wishlistTargetPrice
                        ) <= 0;

        if (wishlistItem) {

            reasons.add(
                    "This product is already on your wishlist"
            );

            if (wishlistTargetPrice != null) {

                if (targetPriceReached) {

                    score += 10;

                    reasons.add(
                            "The current price has reached your wishlist target price"
                    );

                } else {

                    score -= 10;

                    reasons.add(
                            "The current price is still above your wishlist target price"
                    );
                }
            }
        }

        score =
                Math.max(
                        0,
                        Math.min(
                                100,
                                score
                        )
                );

        String recommendation;

        if (
                monthlyBudget.compareTo(
                        BigDecimal.ZERO
                ) > 0
                        && request.price()
                        .compareTo(
                                remainingBudget
                        ) > 0
        ) {

            recommendation =
                    "SKIP";

        } else if (
                wishlistItem
                        && wishlistTargetPrice != null
                        && !targetPriceReached
        ) {

            recommendation =
                    "WAIT_FOR_PRICE_DROP";

        } else if (score >= 80) {

            recommendation =
                    "BUY_NOW";

        } else if (score >= 60) {

            recommendation =
                    "CONSIDER";

        } else if (score >= 40) {

            recommendation =
                    "WAIT";

        } else {

            recommendation =
                    "SKIP";
        }

        return new ShoppingAnalysisResponse(
                score,
                recommendation,

                sameCategoryItems,
                sameColorItems,
                compatibleWardrobeItems,

                monthlyBudget,
                monthlySpent,
                remainingBudget,

                budgetUsagePercentage,
                projectedRemainingBudget,

                wishlistItem,
                wishlistTargetPrice,
                targetPriceReached,

                reasons
        );
    }

    private boolean matchesWishlistItem(
            WishlistItem item,
            ShoppingAnalysisRequest request
    ) {

        boolean sameName =
                item.getName() != null
                        && item.getName()
                        .trim()
                        .equalsIgnoreCase(
                                request.name()
                                        .trim()
                        );

        boolean sameBrand =
                item.getBrand() == null
                        || request.brand() == null
                        || item.getBrand()
                        .trim()
                        .equalsIgnoreCase(
                                request.brand()
                                        .trim()
                        );

        boolean sameCategory =
                item.getCategory()
                        == request.category();

        return sameName
                && sameBrand
                && sameCategory;
    }

    private boolean sameColor(
            String first,
            String second
    ) {

        if (
                first == null
                        || second == null
        ) {
            return false;
        }

        return first
                .trim()
                .equalsIgnoreCase(
                        second.trim()
                );
    }

    private boolean colorsCompatible(
            String wardrobeColor,
            String candidateColor
    ) {

        if (
                wardrobeColor == null
                        || candidateColor == null
        ) {
            return false;
        }

        String first =
                wardrobeColor
                        .trim()
                        .toLowerCase();

        String second =
                candidateColor
                        .trim()
                        .toLowerCase();

        return first.equals(second)
                || NEUTRAL_COLORS.contains(first)
                || NEUTRAL_COLORS.contains(second);
    }
}