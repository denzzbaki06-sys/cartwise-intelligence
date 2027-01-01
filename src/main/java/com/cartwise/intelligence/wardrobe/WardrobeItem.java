package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.user.User;
import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@DynamicUpdate // Metadata, image replacement and wear events must not overwrite each other's unchanged columns.
@Table(name = "wardrobe_items")
public class WardrobeItem {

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

    @Column(length = 50)
    private String size;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private Season season;

    @Column(name = "purchase_price", precision = 12, scale = 2)
    private BigDecimal purchasePrice;

    @Column(length = 3)
    private String currency;

    @Column(name = "purchase_date")
    private LocalDate purchaseDate;

    @Column(name = "wear_count", nullable = false)
    private Integer wearCount;

    @Column(name = "last_worn_at")
    private LocalDate lastWornAt;

    @Column(name = "image_url", length = 1000)
    private String imageUrl;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    protected WardrobeItem() {
    }

    public WardrobeItem(
            User user,
            String name,
            String brand,
            ProductCategory category,
            String color,
            String size,
            Season season,
            BigDecimal purchasePrice,
            String currency,
            LocalDate purchaseDate,
            String imageUrl
    ) {
        this.user = user;
        this.name = name;
        this.brand = brand;
        this.category = category;
        this.color = color;
        this.size = size;
        this.season = season;
        this.purchasePrice = purchasePrice;
        this.currency = currency;
        this.purchaseDate = purchaseDate;
        this.imageUrl = imageUrl;
        this.wearCount = 0;
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;

        if (wearCount == null) {
            wearCount = 0;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public void updateMetadata(String name, String brand, ProductCategory category, String color,
                               String size, Season season, BigDecimal purchasePrice, String currency,
                               LocalDate purchaseDate) {
        this.name = name;
        this.brand = brand;
        this.category = category;
        this.color = color;
        this.size = size;
        this.season = season;
        this.purchasePrice = purchasePrice;
        this.currency = currency;
        this.purchaseDate = purchaseDate;
    }

    public void markAsWorn() {
        wearCount++;
        lastWornAt = LocalDate.now();
    }

    public void updateImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public String getName() { return name; }
    public String getBrand() { return brand; }
    public ProductCategory getCategory() { return category; }
    public String getColor() { return color; }
    public String getSize() { return size; }
    public Season getSeason() { return season; }
    public BigDecimal getPurchasePrice() { return purchasePrice; }
    public String getCurrency() { return currency; }
    public LocalDate getPurchaseDate() { return purchaseDate; }
    public Integer getWearCount() { return wearCount; }
    public LocalDate getLastWornAt() { return lastWornAt; }
    public String getImageUrl() { return imageUrl; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
