package com.cartwise.intelligence.budget;

import com.cartwise.intelligence.user.User;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "monthly_budgets",
        uniqueConstraints = @UniqueConstraint(
                columnNames = {"user_id", "year", "month"}
        )
)
public class MonthlyBudget {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private Integer year;

    @Column(nullable = false)
    private Integer month;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(length = 3, nullable = false)
    private String currency;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected MonthlyBudget() {
    }

    public MonthlyBudget(
            User user,
            Integer year,
            Integer month,
            BigDecimal amount,
            String currency
    ) {
        this.user = user;
        this.year = year;
        this.month = month;
        this.amount = amount;
        this.currency = currency;
    }

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public Integer getYear() { return year; }
    public Integer getMonth() { return month; }
    public BigDecimal getAmount() { return amount; }
    public String getCurrency() { return currency; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void updateAmount(
            BigDecimal amount,
            String currency
    ) {
        this.amount = amount;
        this.currency = currency;
    }
}