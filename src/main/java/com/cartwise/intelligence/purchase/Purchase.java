package com.cartwise.intelligence.purchase;

import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.user.User;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "purchases")
public class Purchase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(length = 100)
    private String brand;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private ProductCategory category;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Column(nullable = false, length = 3)
    private String currency;

    @Column(name = "purchased_at", nullable = false)
    private LocalDate purchasedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected Purchase() {
    }

    public Purchase(
            User user,
            String name,
            String brand,
            ProductCategory category,
            BigDecimal price,
            String currency,
            LocalDate purchasedAt
    ) {
        this.user = user;
        this.name = name;
        this.brand = brand;
        this.category = category;
        this.price = price;
        this.currency = currency;
        this.purchasedAt = purchasedAt;
    }

    @PrePersist
    void prePersist() {

        if (purchasedAt == null) {
            purchasedAt = LocalDate.now();
        }

        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getName() {
        return name;
    }

    public String getBrand() {
        return brand;
    }

    public ProductCategory getCategory() {
        return category;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public String getCurrency() {
        return currency;
    }

    public LocalDate getPurchasedAt() {
        return purchasedAt;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}