package com.cartwise.intelligence.membership;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class MembershipPolicyTest {
    @Test
    void everyTierUsesTheApprovedWorldCountBoundaries() {
        assertCountLimit(MembershipPlan.ESSENTIAL, 1);
        assertCountLimit(MembershipPlan.PLUS, 2);
        assertCountLimit(MembershipPlan.ELITE, 5);
        assertNull(MembershipPlan.BLACK.activeWorldLimit());
        assertTrue(MembershipPlan.BLACK.permitsAnotherWorld(0));
        assertTrue(MembershipPlan.BLACK.permitsAnotherWorld(Long.MAX_VALUE));
        for (MembershipPlan plan : MembershipPlan.values()) {
            assertThrows(IllegalArgumentException.class, () -> plan.permitsAnotherWorld(-1));
            assertFalse(MembershipPolicy.snapshot(plan).worldCountPolicy().enforced());
            assertEquals(plan == MembershipPlan.BLACK,
                    MembershipPolicy.snapshot(plan).worldCountPolicy().unlimitedCount());
        }
    }

    @Test
    void allFourTiersPreserveLegacyWishlistAndDenyEveryUnreleasedAction() {
        var allowed = Set.of(MembershipAction.WISHLIST_READ_ITEMS, MembershipAction.WISHLIST_ADD_ITEM);
        for (MembershipPlan plan : MembershipPlan.values()) {
            for (MembershipAction action : MembershipAction.values()) {
                assertEquals(allowed.contains(action) ? MembershipPolicy.Decision.ALLOWED
                                : MembershipPolicy.Decision.NOT_RELEASED,
                        MembershipPolicy.decide(plan, action), plan + "/" + action);
            }
        }
    }

    @Test
    void catalogContainsExactlyActiveScopeAndNoDeferredFeatures() {
        var expected = Set.of(MembershipFeature.WORLD, MembershipFeature.UNIVERSE, MembershipFeature.LIVE,
                MembershipFeature.DIMENSION, MembershipFeature.DISTRICT, MembershipFeature.SOCIAL,
                MembershipFeature.REELS, MembershipFeature.CONNECT, MembershipFeature.BATTLE,
                MembershipFeature.STORIES, MembershipFeature.TREND, MembershipFeature.CHALLENGE,
                MembershipFeature.JOURNAL, MembershipFeature.MOODBOARD, MembershipFeature.WISHLIST,
                MembershipFeature.CLOSET_TOUR, MembershipFeature.FIRST_LOOK);
        assertEquals(15, Arrays.stream(MembershipFeature.values()).filter(f -> !f.isActiveScope()).count());
        for (MembershipPlan plan : MembershipPlan.values()) {
            var snapshot = MembershipPolicy.snapshot(plan);
            assertEquals(plan, snapshot.plan());
            assertEquals(4, snapshot.planCatalog().size());
            assertEquals(Arrays.asList(MembershipPlan.values()),
                    snapshot.planCatalog().stream().map(MembershipPolicy.PlanAccess::tier).toList());
            for (var entry : snapshot.planCatalog()) {
                assertEquals(entry.tier().activeWorldLimit(), entry.worldLimit());
                assertEquals(entry.tier() == MembershipPlan.BLACK, entry.unlimitedWorldCount());
            }
            assertEquals(17, snapshot.features().size());
            assertEquals(expected, Set.copyOf(snapshot.features().stream().map(MembershipPolicy.FeatureAccess::feature).toList()));
            for (var feature : snapshot.features()) {
                assertEquals(feature.feature() == MembershipFeature.WISHLIST
                        ? MembershipFeature.Availability.PARTIAL : MembershipFeature.Availability.PLANNED,
                        feature.availability());
                assertFalse(feature.actions().isEmpty());
                for (var action : feature.actions()) {
                    assertEquals(feature.feature(), action.action().feature());
                    assertEquals(MembershipPolicy.decide(plan, action.action()), action.decision());
                }
            }
        }
        assertTrue(Arrays.stream(MembershipAction.values()).allMatch(a -> a.feature().isActiveScope()));
    }

    @Test
    void nullAuthorityAndUnknownActionCannotPermitAnything() {
        assertThrows(NullPointerException.class, () -> MembershipPolicy.decide(null, MembershipAction.WISHLIST_READ_ITEMS));
        assertThrows(NullPointerException.class, () -> MembershipPolicy.decide(MembershipPlan.ESSENTIAL, null));
        assertThrows(IllegalArgumentException.class, () -> MembershipAction.valueOf("UNRECOGNIZED"));
    }

    private void assertCountLimit(MembershipPlan plan, int limit) {
        assertEquals(Integer.valueOf(limit), plan.activeWorldLimit());
        assertTrue(plan.permitsAnotherWorld(limit - 1L));
        assertFalse(plan.permitsAnotherWorld(limit));
        assertFalse(plan.permitsAnotherWorld(limit + 1L));
    }
}
