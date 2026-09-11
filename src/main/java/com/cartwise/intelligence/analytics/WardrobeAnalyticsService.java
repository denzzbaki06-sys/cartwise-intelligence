package com.cartwise.intelligence.analytics;

import com.cartwise.intelligence.analytics.dto.WardrobeAnalyticsResponse;
import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.WardrobeItem;
import com.cartwise.intelligence.wardrobe.WardrobeItemRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class WardrobeAnalyticsService {

    private final WardrobeItemRepository wardrobeItemRepository;
    private final UserRepository userRepository;

    public WardrobeAnalyticsService(
            WardrobeItemRepository wardrobeItemRepository,
            UserRepository userRepository
    ) {
        this.wardrobeItemRepository = wardrobeItemRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public WardrobeAnalyticsResponse getAnalytics(String email) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException("User not found")
                );

        List<WardrobeItem> items =
                wardrobeItemRepository.findAllByUserId(user.getId());

        int totalItems = items.size();

        BigDecimal totalWardrobeValue = items.stream()
                .map(WardrobeItem::getPurchasePrice)
                .filter(price -> price != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        int totalWearCount = items.stream()
                .mapToInt(item ->
                        item.getWearCount() == null
                                ? 0
                                : item.getWearCount()
                )
                .sum();

        int neverWornItems = (int) items.stream()
                .filter(item ->
                        item.getWearCount() == null
                                || item.getWearCount() == 0
                )
                .count();

        BigDecimal averageCostPerWear =
                calculateAverageCostPerWear(items);

        Map<String, Long> categoryDistribution =
                items.stream()
                        .collect(
                                Collectors.groupingBy(
                                        item -> item.getCategory().name(),
                                        Collectors.counting()
                                )
                        );

        Map<String, Long> seasonDistribution =
                items.stream()
                        .collect(
                                Collectors.groupingBy(
                                        item -> item.getSeason().name(),
                                        Collectors.counting()
                                )
                        );

        WardrobeAnalyticsResponse.ItemInsight mostWorn =
                items.stream()
                        .max(
                                Comparator.comparingInt(
                                        this::wearCount
                                )
                        )
                        .map(this::toInsight)
                        .orElse(null);

        WardrobeAnalyticsResponse.ItemInsight leastWorn =
                items.stream()
                        .min(
                                Comparator.comparingInt(
                                        this::wearCount
                                )
                        )
                        .map(this::toInsight)
                        .orElse(null);

        return new WardrobeAnalyticsResponse(
                totalItems,
                totalWardrobeValue,
                totalWearCount,
                averageCostPerWear,
                neverWornItems,
                categoryDistribution,
                seasonDistribution,
                mostWorn,
                leastWorn
        );
    }

    private BigDecimal calculateAverageCostPerWear(
            List<WardrobeItem> items
    ) {

        List<BigDecimal> values = items.stream()
                .filter(item ->
                        item.getPurchasePrice() != null
                                && wearCount(item) > 0
                )
                .map(this::calculateCostPerWear)
                .toList();

        if (values.isEmpty()) {
            return BigDecimal.ZERO;
        }

        BigDecimal total = values.stream()
                .reduce(
                        BigDecimal.ZERO,
                        BigDecimal::add
                );

        return total.divide(
                BigDecimal.valueOf(values.size()),
                2,
                RoundingMode.HALF_UP
        );
    }

    private BigDecimal calculateCostPerWear(
            WardrobeItem item
    ) {

        if (item.getPurchasePrice() == null
                || wearCount(item) == 0) {
            return null;
        }

        return item.getPurchasePrice()
                .divide(
                        BigDecimal.valueOf(
                                wearCount(item)
                        ),
                        2,
                        RoundingMode.HALF_UP
                );
    }

    private int wearCount(WardrobeItem item) {
        return item.getWearCount() == null
                ? 0
                : item.getWearCount();
    }

    private WardrobeAnalyticsResponse.ItemInsight toInsight(
            WardrobeItem item
    ) {

        return new WardrobeAnalyticsResponse.ItemInsight(
                item.getId(),
                item.getName(),
                item.getBrand(),
                wearCount(item),
                item.getPurchasePrice(),
                calculateCostPerWear(item)
        );
    }
}