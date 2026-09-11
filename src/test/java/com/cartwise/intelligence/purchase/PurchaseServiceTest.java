package com.cartwise.intelligence.purchase;

import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.purchase.dto.MonthlySpendingResponse;
import com.cartwise.intelligence.purchase.dto.PurchaseRequest;
import com.cartwise.intelligence.purchase.dto.PurchaseResponse;
import com.cartwise.intelligence.user.Role;
import com.cartwise.intelligence.user.User;
import com.cartwise.intelligence.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PurchaseServiceTest {

    @Mock
    private PurchaseRepository purchaseRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private PurchaseService purchaseService;

    private User user;

    @BeforeEach
    void setUp() {

        user = new User(
                "Deniz",
                "Baki",
                "deniz@test.com",
                "password",
                Role.CUSTOMER
        );
    }

    @Test
    void shouldCreatePurchase() {

        PurchaseRequest request =
                new PurchaseRequest(
                        "Black Leather Bag",
                        "Mango",
                        ProductCategory.BAG,
                        new BigDecimal("1499.90"),
                        "TRY",
                        LocalDate.of(2026, 9, 5)
                );

        when(
                userRepository.findByEmail(
                        "deniz@test.com"
                )
        ).thenReturn(
                Optional.of(user)
        );

        when(
                purchaseRepository.save(
                        any(Purchase.class)
                )
        ).thenAnswer(invocation ->
                invocation.getArgument(0)
        );

        PurchaseResponse response =
                purchaseService.create(
                        "deniz@test.com",
                        request
                );

        assertEquals(
                "Black Leather Bag",
                response.name()
        );

        assertEquals(
                "Mango",
                response.brand()
        );

        assertEquals(
                ProductCategory.BAG,
                response.category()
        );

        assertEquals(
                new BigDecimal("1499.90"),
                response.price()
        );

        assertEquals(
                "TRY",
                response.currency()
        );

        assertEquals(
                LocalDate.of(2026, 9, 5),
                response.purchasedAt()
        );
    }

    @Test
    void shouldReturnMonthlySpending() {

        when(
                userRepository.findByEmail(
                        "deniz@test.com"
                )
        ).thenReturn(
                Optional.of(user)
        );

        Purchase firstPurchase =
                new Purchase(
                        user,
                        "Black Leather Bag",
                        "Mango",
                        ProductCategory.BAG,
                        new BigDecimal("1499.90"),
                        "TRY",
                        LocalDate.of(2026, 9, 5)
                );

        Purchase secondPurchase =
                new Purchase(
                        user,
                        "Basic White Shirt",
                        "Zara",
                        ProductCategory.TOP,
                        new BigDecimal("899.90"),
                        "TRY",
                        LocalDate.of(2026, 9, 7)
                );

        when(
                purchaseRepository
                        .findAllByUserIdAndPurchasedAtBetween(
                                any(),
                                any(),
                                any()
                        )
        ).thenReturn(
                List.of(
                        firstPurchase,
                        secondPurchase
                )
        );

        MonthlySpendingResponse response =
                purchaseService.getMonthlySpending(
                        "deniz@test.com",
                        2026,
                        9
                );

        assertEquals(
                new BigDecimal("2399.80"),
                response.totalSpent()
        );

        assertEquals(
                2,
                response.purchaseCount()
        );

        assertEquals(
                "TRY",
                response.currency()
        );

        assertEquals(
                2026,
                response.year()
        );

        assertEquals(
                9,
                response.month()
        );
    }
}