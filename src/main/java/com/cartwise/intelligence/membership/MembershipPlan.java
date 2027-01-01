package com.cartwise.intelligence.membership;

/** Stable tier identifiers, not security roles or payment states. */
public enum MembershipPlan {
    ESSENTIAL(1), PLUS(2), ELITE(5), BLACK(null);

    private final Integer activeWorldLimit;

    MembershipPlan(Integer activeWorldLimit) {
        this.activeWorldLimit = activeWorldLimit;
    }

    /** Null means no fixed count cap, not unlimited storage or computation. */
    public Integer activeWorldLimit() {
        return activeWorldLimit;
    }

    /** Pure count policy; not a reservation, persistence or permission to create a world. */
    public boolean permitsAnotherWorld(long activeWorldCount) {
        if (activeWorldCount < 0) {
            throw new IllegalArgumentException("Active world count cannot be negative");
        }
        return activeWorldLimit == null || activeWorldCount < activeWorldLimit;
    }
}
