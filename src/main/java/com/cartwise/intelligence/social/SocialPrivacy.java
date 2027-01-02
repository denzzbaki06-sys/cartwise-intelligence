package com.cartwise.intelligence.social;

import java.util.Locale;

/** Pure visibility decisions; a block always wins over profile or follow visibility. */
public final class SocialPrivacy {
    private SocialPrivacy() {}

    public enum Visibility { PRIVATE, PUBLIC }
    public enum FollowStatus { PENDING, ACCEPTED }
    public enum Relationship { NONE, PENDING, FOLLOWING, SELF }

    /** Hidden profiles can be found only by their owner or an existing relationship. */
    public static boolean canFind(boolean self, boolean blocked, boolean discoverable, boolean related) {
        return !blocked && (self || discoverable || related);
    }

    /** A private profile's bio and counts are accessible only to self or accepted followers. */
    public static boolean canReadDetails(boolean self, boolean blocked, boolean discoverable,
                                         boolean related, Visibility visibility, FollowStatus outgoing) {
        return canFind(self, blocked, discoverable, related)
                && (self || visibility == Visibility.PUBLIC || outgoing == FollowStatus.ACCEPTED);
    }

    public static FollowStatus initialFollow(Visibility targetVisibility) {
        return targetVisibility == Visibility.PUBLIC ? FollowStatus.ACCEPTED : FollowStatus.PENDING;
    }

    public static Relationship relationship(boolean self, FollowStatus outgoing) {
        if (self) return Relationship.SELF;
        if (outgoing == FollowStatus.PENDING) return Relationship.PENDING;
        if (outgoing == FollowStatus.ACCEPTED) return Relationship.FOLLOWING;
        return Relationship.NONE;
    }

    public static String normalizeHandle(String value) {
        if (value == null || !value.matches("[A-Za-z0-9_]{3,24}")) {
            throw new IllegalArgumentException("Handle must contain 3–24 letters, numbers or underscores");
        }
        return value.toLowerCase(Locale.ROOT);
    }
}
