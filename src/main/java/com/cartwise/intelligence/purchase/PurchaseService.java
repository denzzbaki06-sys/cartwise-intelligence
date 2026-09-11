package com.cartwise.intelligence.purchase;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.purchase.dto.MonthlySpendingResponse;
import com.cartwise.intelligence.purchase.dto.PurchaseRequest;
import com.cartwise.intelligence.purchase.dto.PurchaseResponse;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@Service
public class PurchaseService {

    private final PurchaseRepository purchaseRepository;
    private final UserRepository userRepository;

    public PurchaseService(
            PurchaseRepository purchaseRepository,
            UserRepository userRepository
    ) {
        this.purchaseRepository = purchaseRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public PurchaseResponse create(
            String email,
            PurchaseRequest request
    ) {

        User user = getUser(email);

        Purchase purchase = new Purchase(
                user,
                request.name(),
                request.brand(),
                request.category(),
                request.price(),
                request.currency(),
                request.purchasedAt()
        );

        return toResponse(
                purchaseRepository.save(purchase)
        );
    }

    @Transactional(readOnly = true)
    public List<PurchaseResponse> getAll(
            String email
    ) {

        User user = getUser(email);

        return purchaseRepository
                .findAllByUserIdOrderByPurchasedAtDesc(
                        user.getId()
                )
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public MonthlySpendingResponse getMonthlySpending(
            String email,
            int year,
            int month
    ) {

        User user = getUser(email);

        YearMonth yearMonth =
                YearMonth.of(year, month);

        LocalDate startDate =
                yearMonth.atDay(1);

        LocalDate endDate =
                yearMonth.atEndOfMonth();

        List<Purchase> purchases =
                purchaseRepository
                        .findAllByUserIdAndPurchasedAtBetween(
                                user.getId(),
                                startDate,
                                endDate
                        );

        BigDecimal totalSpent =
                purchases.stream()
                        .map(Purchase::getPrice)
                        .reduce(
                                BigDecimal.ZERO,
                                BigDecimal::add
                        );

        String currency =
                purchases.stream()
                        .findFirst()
                        .map(Purchase::getCurrency)
                        .orElse("TRY");

        return new MonthlySpendingResponse(
                year,
                month,
                totalSpent,
                purchases.size(),
                currency
        );
    }

    private User getUser(
            String email
    ) {

        return userRepository
                .findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "User not found"
                        )
                );
    }

    private PurchaseResponse toResponse(
            Purchase purchase
    ) {

        return new PurchaseResponse(
                purchase.getId(),
                purchase.getName(),
                purchase.getBrand(),
                purchase.getCategory(),
                purchase.getPrice(),
                purchase.getCurrency(),
                purchase.getPurchasedAt(),
                purchase.getCreatedAt()
        );
    }
}