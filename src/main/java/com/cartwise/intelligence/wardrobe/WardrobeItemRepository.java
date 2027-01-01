package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.product.ProductCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WardrobeItemRepository
        extends JpaRepository<WardrobeItem, Long> {

    List<WardrobeItem> findAllByUserId(Long userId);

    boolean existsByImageUrlAndUserId(String imageUrl, Long userId);

    boolean existsByImageUrlAndUserIdNot(String imageUrl, Long userId);

    List<WardrobeItem> findAllByUserIdAndCategory(
            Long userId,
            ProductCategory category
    );

    List<WardrobeItem> findAllByUserIdAndSeason(
            Long userId,
            Season season
    );

    List<WardrobeItem> findAllByUserIdAndSeasonIn(
            Long userId,
            List<Season> seasons
    );

    Optional<WardrobeItem> findByIdAndUserId(
            Long id,
            Long userId
    );
}
