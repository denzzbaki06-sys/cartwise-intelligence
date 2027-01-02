package com.cartwise.intelligence.social;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class SocialSafetyPolicyTest {
    @Test
    void ownBlockAllowsReportingButOtherBlockedOrHiddenTargetsAreNotDiscoverable() {
        for (boolean own : new boolean[]{false, true})
            for (boolean blocked : new boolean[]{false, true})
                for (boolean discoverable : new boolean[]{false, true})
                    for (boolean related : new boolean[]{false, true})
                        assertEquals(own || (!blocked && (discoverable || related)),
                                SocialSafetyPolicy.mayReport(own, blocked, discoverable, related));
    }

    @Test
    void sizeAndCursorAreBoundedAndStable() {
        assertEquals(25, SocialSafetyPolicy.pageSize(null));
        assertEquals(1, SocialSafetyPolicy.pageSize(1));
        assertEquals(100, SocialSafetyPolicy.pageSize(100));
        assertThrows(IllegalArgumentException.class, () -> SocialSafetyPolicy.pageSize(0));
        assertThrows(IllegalArgumentException.class, () -> SocialSafetyPolicy.pageSize(101));
        assertEquals("", SocialSafetyPolicy.cursor(null));
        assertEquals("", SocialSafetyPolicy.cursor(""));
        assertEquals("hello_1", SocialSafetyPolicy.cursor("HELLO_1"));
        assertThrows(IllegalArgumentException.class, () -> SocialSafetyPolicy.cursor("bad cursor"));
        assertThrows(IllegalArgumentException.class, () -> SocialSafetyPolicy.cursor("a"));
    }

    @Test
    void onlyAnExtraRowCreatesContinuation() {
        for (int size = 1; size <= 100; size++) {
            var exact = java.util.Collections.nCopies(size, "item");
            var extra = java.util.Collections.nCopies(size + 1, "item");
            assertEquals(size, SocialSafetyPolicy.pageItems(extra, size).size());
            assertEquals(exact, SocialSafetyPolicy.pageItems(exact, size));
            assertTrue(SocialSafetyPolicy.hasMore(extra, size));
            assertFalse(SocialSafetyPolicy.hasMore(exact, size));
            assertFalse(SocialSafetyPolicy.hasMore(List.of(), size));
            assertTrue(SocialSafetyPolicy.pageItems(List.of(), size).isEmpty());
        }
    }

    @Test
    void previewBudgetsAreTechnicalNotMembershipDependent() {
        assertEquals(20, SocialSafetyPolicy.Action.PROFILE_EDIT.hourlyLimit());
        assertEquals(30, SocialSafetyPolicy.Action.FOLLOW.hourlyLimit());
        assertEquals(50, SocialSafetyPolicy.Action.MUTE.hourlyLimit());
        assertEquals(10, SocialSafetyPolicy.Action.REPORT.hourlyLimit());
    }
}
