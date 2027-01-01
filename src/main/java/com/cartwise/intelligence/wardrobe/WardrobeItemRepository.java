package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.product.ProductCategory;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    // Only transactional mutation routes acquire the lock; ordinary reads retain their previous contract.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from WardrobeItem w where w.id = :id and w.user.id = :userId")
    Optional<WardrobeItem> findOwnedForMutation(@Param("id") Long id, @Param("userId") Long userId);
}
