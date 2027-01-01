package com.cartwise.intelligence.membership;

import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/** Membership eligibility only; resource authorization and safety checks still apply. */
public final class MembershipPolicy {
    private MembershipPolicy() {}

    public enum Decision { ALLOWED, NOT_RELEASED, DEFERRED }

    public static Decision decide(MembershipPlan plan, MembershipAction action) {
        Objects.requireNonNull(plan, "Server-resolved membership plan is required");
        Objects.requireNonNull(action, "Known action is required");
        if (!action.feature().isActiveScope()) {
            return Decision.DEFERRED;
        }

        // Preserve the already released owner-private wishlist for all four tiers.
        // No other draft access matrix or hypothetical paid capability is enabled.
        return switch (action) {
            case WISHLIST_READ_ITEMS, WISHLIST_ADD_ITEM -> Decision.ALLOWED;
            default -> Decision.NOT_RELEASED;
        };
    }

    public static Entitlements snapshot(MembershipPlan plan) {
        Objects.requireNonNull(plan);
        List<FeatureAccess> features = Arrays.stream(MembershipFeature.values())
                .filter(MembershipFeature::isActiveScope)
                .map(feature -> new FeatureAccess(feature, feature.availability(),
                        Arrays.stream(MembershipAction.values())
                                .filter(action -> action.feature() == feature)
                                .map(action -> new ActionAccess(action, decide(plan, action)))
                                .toList()))
                .toList();

        Integer limit = plan.activeWorldLimit();
        return new Entitlements(plan, new WorldCountPolicy(limit, limit == null, false), features);
    }

    public record Entitlements(MembershipPlan plan, WorldCountPolicy worldCountPolicy,
                               List<FeatureAccess> features) {}
    public record WorldCountPolicy(Integer limit, boolean unlimitedCount, boolean enforced) {}
    public record FeatureAccess(MembershipFeature feature, MembershipFeature.Availability availability,
                                List<ActionAccess> actions) {}
    public record ActionAccess(MembershipAction action, Decision decision) {}
}
