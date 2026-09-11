package com.cartwise.intelligence.wishlist;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WishlistItemRepository
        extends JpaRepository<WishlistItem, Long> {

    List<WishlistItem> findAllByUserId(Long userId);

    Optional<WishlistItem> findByIdAndUserId(
            Long id,
            Long userId
    );
}