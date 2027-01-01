package com.cartwise.intelligence.membership;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Server-owned tier assignment. No public or application write path in this phase. */
@Entity
@Table(name = "membership_assignments")
public class MembershipAssignment {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "plan", nullable = false, length = 20)
    private MembershipPlan plan;

    protected MembershipAssignment() {}

    public MembershipPlan getPlan() {
        return plan;
    }
}
