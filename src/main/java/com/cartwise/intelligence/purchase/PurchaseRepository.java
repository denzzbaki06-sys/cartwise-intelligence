package com.cartwise.intelligence.purchase;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface PurchaseRepository
        extends JpaRepository<Purchase, Long> {

    List<Purchase> findAllByUserIdOrderByPurchasedAtDesc(
            Long userId
    );

    List<Purchase> findAllByUserIdAndPurchasedAtBetween(
            Long userId,
            LocalDate startDate,
            LocalDate endDate
    );
}