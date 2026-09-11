package com.cartwise.intelligence.wishlist;

import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.user.User;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "wishlist_items")
public class WishlistItem {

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

    @Column(length = 100)
    private String color;

    @Column(name = "target_price", precision = 12, scale = 2)
    private BigDecimal targetPrice;

    @Column(name = "current_price", precision = 12, scale = 2)
    private BigDecimal currentPrice;

    @Column(length = 3)
    private String currency;

    @Column(name = "product_url", length = 1000)
    private String productUrl;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected WishlistItem() {
    }

    public WishlistItem(
            User user,
            String name,
            String brand,
            ProductCategory category,
            String color,
            BigDecimal targetPrice,
            BigDecimal currentPrice,
            String currency,
            String productUrl
    ) {
        this.user = user;
        this.name = name;
        this.brand = brand;
        this.category = category;
        this.color = color;
        this.targetPrice = targetPrice;
        this.currentPrice = currentPrice;
        this.currency = currency;
        this.productUrl = productUrl;
    }

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public String getName() { return name; }
    public String getBrand() { return brand; }
    public ProductCategory getCategory() { return category; }
    public String getColor() { return color; }
    public BigDecimal getTargetPrice() { return targetPrice; }
    public BigDecimal getCurrentPrice() { return currentPrice; }
    public String getCurrency() { return currency; }
    public String getProductUrl() { return productUrl; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void updateCurrentPrice(BigDecimal currentPrice) {
        this.currentPrice = currentPrice;
    }
}