package com.cartwise.intelligence.social;

import java.util.List;

/** Preview limits: operational safeguards, not paid quotas or release policy. */
public final class SocialSafetyPolicy {
    private SocialSafetyPolicy() {}

    public enum Action {
        PROFILE_EDIT(20), FOLLOW(30), MUTE(50), REPORT(10);
        private final int hourlyLimit;
        Action(int hourlyLimit) { this.hourlyLimit = hourlyLimit; }
        public int hourlyLimit() { return hourlyLimit; }
    }

    public enum ReportReason { SPAM, HARASSMENT, IMPERSONATION, INAPPROPRIATE_PROFILE, OTHER }
    public enum ReviewDecision { REVIEWED, DISMISSED }
    public enum ListKind { FOLLOWERS, FOLLOWING, REQUESTS, BLOCKS, MUTES }

    public static int pageSize(Integer requested) {
        if (requested == null) return 25;
        if (requested < 1 || requested > 100) throw new IllegalArgumentException("Page size must be 1-100");
        return requested;
    }

    /** Empty means first page; a nonempty cursor is a normalized stable social handle. */
    public static String cursor(String after) {
        return after == null || after.isEmpty() ? "" : SocialPrivacy.normalizeHandle(after);
    }

    public static boolean mayReport(boolean ownBlock, boolean blocked, boolean discoverable, boolean related) {
        return ownBlock || SocialPrivacy.canFind(false, blocked, discoverable, related);
    }

    public static <T> List<T> pageItems(List<T> fetched, int size) {
        return List.copyOf(fetched.subList(0, Math.min(fetched.size(), size)));
    }

    public static boolean hasMore(List<?> fetched, int size) {
        return fetched.size() > size;
    }
}
