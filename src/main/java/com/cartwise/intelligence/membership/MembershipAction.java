package com.cartwise.intelligence.membership;

/** Named operations. New operations are denied until the policy explicitly permits them. */
public enum MembershipAction {
    WORLD_CREATE(MembershipFeature.WORLD),
    WORLD_VISIT(MembershipFeature.WORLD),
    UNIVERSE_COLLECT(MembershipFeature.UNIVERSE),
    LIVE_CUSTOMIZE_ATMOSPHERE(MembershipFeature.LIVE),
    DIMENSION_VIEW_AR(MembershipFeature.DIMENSION),
    DISTRICT_VISIT(MembershipFeature.DISTRICT),
    SOCIAL_FOLLOW(MembershipFeature.SOCIAL),
    REELS_PUBLISH(MembershipFeature.REELS),
    CONNECT_SEND_MESSAGE(MembershipFeature.CONNECT),
    BATTLE_ENTER(MembershipFeature.BATTLE),
    STORIES_PUBLISH(MembershipFeature.STORIES),
    TREND_DISCOVER(MembershipFeature.TREND),
    CHALLENGE_ENTER(MembershipFeature.CHALLENGE),
    JOURNAL_PUBLISH(MembershipFeature.JOURNAL),
    MOODBOARD_CREATE(MembershipFeature.MOODBOARD),
    WISHLIST_READ_ITEMS(MembershipFeature.WISHLIST),
    WISHLIST_ADD_ITEM(MembershipFeature.WISHLIST),
    WISHLIST_SHARE(MembershipFeature.WISHLIST),
    CLOSET_TOUR_PUBLISH(MembershipFeature.CLOSET_TOUR),
    FIRST_LOOK_DISCOVER(MembershipFeature.FIRST_LOOK);

    private final MembershipFeature feature;

    MembershipAction(MembershipFeature feature) {
        this.feature = feature;
    }

    public MembershipFeature feature() {
        return feature;
    }
}
