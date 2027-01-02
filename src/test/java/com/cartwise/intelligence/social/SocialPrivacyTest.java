package com.cartwise.intelligence.social;

import org.junit.jupiter.api.Test;

import static com.cartwise.intelligence.social.SocialPrivacy.*;
import static com.cartwise.intelligence.social.SocialPrivacy.Visibility.*;
import static org.junit.jupiter.api.Assertions.*;

class SocialPrivacyTest {
    @Test
    void blockedPairsNeverHaveVisibilityInEitherProfileMode() {
        for (Visibility visibility : Visibility.values()) {
            for (boolean discoverable : new boolean[]{false, true}) {
                for (boolean related : new boolean[]{false, true}) {
                    for (FollowStatus follow : FollowStatus.values()) {
                        assertFalse(canFind(false, true, discoverable, related));
                        assertFalse(canReadDetails(false, true, discoverable, related, visibility, follow));
                    }
                }
            }
        }
    }

    @Test
    void hiddenProfilesRequireConnectionAndPrivateDetailsRequireAcceptedOutgoingFollow() {
        assertFalse(canFind(false, false, false, false));
        assertTrue(canFind(false, false, false, true));
        assertFalse(canReadDetails(false, false, true, false, PRIVATE, null));
        assertFalse(canReadDetails(false, false, true, true, PRIVATE, FollowStatus.PENDING));
        assertFalse(canReadDetails(false, false, false, true, PRIVATE, null));
        assertTrue(canReadDetails(false, false, false, true, PRIVATE, FollowStatus.ACCEPTED));
        assertTrue(canReadDetails(false, false, true, false, PUBLIC, null));
        assertFalse(canReadDetails(false, false, false, false, PUBLIC, null));
        assertTrue(canReadDetails(true, false, false, false, PRIVATE, null));
    }

    @Test
    void privateFollowStartsPendingAndHandlesAreNormalized() {
        assertEquals(FollowStatus.PENDING, initialFollow(PRIVATE));
        assertEquals(FollowStatus.ACCEPTED, initialFollow(PUBLIC));
        assertEquals(Relationship.SELF, relationship(true, null));
        assertEquals(Relationship.NONE, relationship(false, null));
        assertEquals(Relationship.PENDING, relationship(false, FollowStatus.PENDING));
        assertEquals(Relationship.FOLLOWING, relationship(false, FollowStatus.ACCEPTED));
        assertEquals("style_01", normalizeHandle("STYLE_01"));
        for (String value : new String[]{"", "a", "my handle", "a/b", "a@b", "a".repeat(25)}) {
            assertThrows(IllegalArgumentException.class, () -> normalizeHandle(value));
        }
    }
}
