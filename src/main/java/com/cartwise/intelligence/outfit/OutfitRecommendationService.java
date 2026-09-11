package com.cartwise.intelligence.outfit;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.outfit.dto.OutfitRecommendationResponse;
import com.cartwise.intelligence.outfit.dto.OutfitScoreBreakdown;
import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import com.cartwise.intelligence.wardrobe.Season;
import com.cartwise.intelligence.wardrobe.WardrobeItem;
import com.cartwise.intelligence.wardrobe.WardrobeItemRepository;
import com.cartwise.intelligence.wardrobe.dto.WardrobeItemResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

@Service
public class OutfitRecommendationService {

    private static final Set<String> NEUTRAL_COLORS = Set.of(
            "black", "white", "gray", "grey", "beige", "cream",
            "navy", "brown", "camel", "charcoal", "tan"
    );

    private final WardrobeItemRepository wardrobeItemRepository;
    private final UserRepository userRepository;

    public OutfitRecommendationService(
            WardrobeItemRepository wardrobeItemRepository,
            UserRepository userRepository
    ) {
        this.wardrobeItemRepository = wardrobeItemRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public OutfitRecommendationResponse recommend(
            String email,
            Season season,
            Occasion occasion
    ) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        List<WardrobeItem> eligibleItems = wardrobeItemRepository
                .findAllByUserIdAndSeasonIn(user.getId(), List.of(season, Season.ALL_SEASON))
                .stream()
                .filter(item -> isOccasionCompatible(item, occasion))
                .toList();

        return generateCandidates(eligibleItems, season, occasion).stream()
                .max(Comparator.comparingInt(candidate -> candidate.scoreBreakdown().total()))
                .map(candidate -> toResponse(candidate, season, occasion))
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No complete outfit could be created for the selected season and occasion"
                ));
    }

    private List<ScoredOutfit> generateCandidates(
            List<WardrobeItem> items,
            Season season,
            Occasion occasion
    ) {
        List<WardrobeItem> tops = byCategory(items, ProductCategory.TOP);
        List<WardrobeItem> bottoms = byCategory(items, ProductCategory.BOTTOM);
        List<WardrobeItem> dresses = byCategory(items, ProductCategory.DRESS);
        List<WardrobeItem> shoes = byCategory(items, ProductCategory.SHOES);
        List<WardrobeItem> outerwear = new ArrayList<>(byCategory(items, ProductCategory.OUTERWEAR));
        outerwear.addFirst(null);

        List<ScoredOutfit> candidates = new ArrayList<>();

        for (WardrobeItem top : tops) {
            for (WardrobeItem bottom : bottoms) {
                for (WardrobeItem shoe : shoes) {
                    for (WardrobeItem outer : outerwear) {
                        candidates.add(score(outfitOf(top, bottom, shoe, outer), season, occasion));
                    }
                }
            }
        }

        for (WardrobeItem dress : dresses) {
            for (WardrobeItem shoe : shoes) {
                for (WardrobeItem outer : outerwear) {
                    candidates.add(score(outfitOf(dress, shoe, outer), season, occasion));
                }
            }
        }

        return candidates;
    }

    private List<WardrobeItem> outfitOf(WardrobeItem... candidates) {
        List<WardrobeItem> outfit = new ArrayList<>();
        for (WardrobeItem item : candidates) {
            if (item != null) {
                outfit.add(item);
            }
        }
        return outfit;
    }

    private List<WardrobeItem> byCategory(
            List<WardrobeItem> items,
            ProductCategory category
    ) {
        return items.stream()
                .filter(item -> item.getCategory() == category)
                .toList();
    }

    private boolean isOccasionCompatible(WardrobeItem item, Occasion occasion) {
        ProductCategory category = item.getCategory();
        if (category == null || category == ProductCategory.OTHER) {
            return false;
        }

        return switch (occasion) {
            case WORK, FORMAL -> category != ProductCategory.ACCESSORY;
            case CASUAL, DATE, PARTY, EVENING, TRAVEL -> true;
        };
    }

    private ScoredOutfit score(
            List<WardrobeItem> outfit,
            Season requestedSeason,
            Occasion occasion
    ) {
        return new ScoredOutfit(
                outfit,
                new OutfitScoreBreakdown(
                        seasonCompatibility(outfit, requestedSeason),
                        occasionCompatibility(outfit, occasion),
                        categoryCompleteness(outfit),
                        colorCompatibility(outfit),
                        wardrobeDiversity(outfit),
                        wearHistory(outfit),
                        costEfficiency(outfit)
                )
        );
    }

    private int seasonCompatibility(List<WardrobeItem> outfit, Season requestedSeason) {
        long exactMatches = outfit.stream()
                .filter(item -> item.getSeason() == requestedSeason)
                .count();
        return exactMatches == outfit.size() ? 20 : 16;
    }

    private int occasionCompatibility(List<WardrobeItem> outfit, Occasion occasion) {
        long neutralPieces = outfit.stream().filter(item -> isNeutral(item.getColor())).count();
        boolean layered = containsCategory(outfit, ProductCategory.OUTERWEAR);

        return switch (occasion) {
            case WORK, FORMAL -> neutralPieces >= 2 ? (layered ? 20 : 18) : 13;
            case DATE, PARTY, EVENING -> layered || neutralPieces >= 1 ? 18 : 14;
            case TRAVEL -> layered ? 18 : 16;
            case CASUAL -> 18;
        };
    }

    private int categoryCompleteness(List<WardrobeItem> outfit) {
        boolean hasShoes = containsCategory(outfit, ProductCategory.SHOES);
        boolean separates = containsCategory(outfit, ProductCategory.TOP)
                && containsCategory(outfit, ProductCategory.BOTTOM);
        return hasShoes && (separates || containsCategory(outfit, ProductCategory.DRESS)) ? 20 : 0;
    }

    private int colorCompatibility(List<WardrobeItem> outfit) {
        long neutralPieces = outfit.stream().filter(item -> isNeutral(item.getColor())).count();
        long namedColors = outfit.stream()
                .map(WardrobeItem::getColor)
                .filter(color -> color != null && !color.isBlank())
                .count();

        if (namedColors == 0) return 6;
        if (neutralPieces == outfit.size()) return 15;
        if (neutralPieces >= 2) return 13;
        return hasRepeatedColor(outfit) ? 11 : 8;
    }

    private int wardrobeDiversity(List<WardrobeItem> outfit) {
        long distinctCategories = outfit.stream().map(WardrobeItem::getCategory).distinct().count();
        return distinctCategories >= 4 ? 10 : 8;
    }

    private int wearHistory(List<WardrobeItem> outfit) {
        double averageWears = outfit.stream()
                .mapToInt(item -> item.getWearCount() == null ? 0 : item.getWearCount())
                .average()
                .orElse(0);
        if (averageWears <= 1) return 10;
        if (averageWears <= 3) return 8;
        if (averageWears <= 6) return 5;
        return 2;
    }

    private int costEfficiency(List<WardrobeItem> outfit) {
        List<BigDecimal> costs = outfit.stream()
                .map(this::costPerWear)
                .flatMap(Optional::stream)
                .toList();
        if (costs.isEmpty()) return 0;

        BigDecimal average = costs.stream()
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(costs.size()), 2, RoundingMode.HALF_UP);
        if (average.compareTo(BigDecimal.valueOf(250)) <= 0) return 5;
        if (average.compareTo(BigDecimal.valueOf(750)) <= 0) return 3;
        return 1;
    }

    private OutfitRecommendationResponse toResponse(
            ScoredOutfit candidate,
            Season season,
            Occasion occasion
    ) {
        OutfitScoreBreakdown breakdown = candidate.scoreBreakdown();
        List<String> reasons = new ArrayList<>();
        reasons.add("Complete " + (containsCategory(candidate.items(), ProductCategory.DRESS)
                ? "dress-and-shoes" : "top, bottom and shoes") + " foundation.");
        reasons.add("Season compatibility: " + breakdown.seasonCompatibility() + "/20.");
        reasons.add("Color compatibility: " + breakdown.colorCompatibility() + "/15.");

        if (breakdown.wearHistory() >= 8) {
            reasons.add("Prioritises pieces that have had less wardrobe rotation.");
        }
        if (breakdown.costEfficiency() > 0) {
            reasons.add("Cost-per-wear contributes " + breakdown.costEfficiency() + "/5.");
        }

        return new OutfitRecommendationResponse(
                Math.min(100, breakdown.total()),
                season.name(),
                occasion.name(),
                candidate.items().stream().map(this::toWardrobeItemResponse).toList(),
                reasons,
                breakdown
        );
    }

    private boolean containsCategory(List<WardrobeItem> outfit, ProductCategory category) {
        return outfit.stream().anyMatch(item -> item.getCategory() == category);
    }

    private boolean hasRepeatedColor(List<WardrobeItem> outfit) {
        List<String> colors = outfit.stream()
                .map(WardrobeItem::getColor)
                .filter(color -> color != null && !color.isBlank())
                .map(color -> color.trim().toLowerCase(Locale.ROOT))
                .toList();
        return colors.stream().distinct().count() < colors.size();
    }

    private boolean isNeutral(String color) {
        return color != null && NEUTRAL_COLORS.contains(color.trim().toLowerCase(Locale.ROOT));
    }

    private Optional<BigDecimal> costPerWear(WardrobeItem item) {
        if (item.getPurchasePrice() == null || item.getWearCount() == null || item.getWearCount() == 0) {
            return Optional.empty();
        }
        return Optional.of(item.getPurchasePrice().divide(
                BigDecimal.valueOf(item.getWearCount()), 2, RoundingMode.HALF_UP
        ));
    }

    private WardrobeItemResponse toWardrobeItemResponse(WardrobeItem item) {
        return new WardrobeItemResponse(
                item.getId(), item.getName(), item.getBrand(), item.getCategory(),
                item.getColor(), item.getSize(), item.getSeason(), item.getPurchasePrice(),
                item.getCurrency(), item.getPurchaseDate(), item.getWearCount(), item.getLastWornAt(),
                costPerWear(item).orElse(null), item.getImageUrl(), item.getCreatedAt(), item.getUpdatedAt()
        );
    }

    private record ScoredOutfit(List<WardrobeItem> items, OutfitScoreBreakdown scoreBreakdown) {
    }
}
