package com.cartwise.intelligence.membership;

/** Master Plan v1.2 scope. Deferred features never appear in the client catalog. */
public enum MembershipFeature {
    WORLD, UNIVERSE, LIVE, DIMENSION, DISTRICT,
    SOCIAL, REELS, CONNECT, BATTLE, STORIES, TREND,
    CHALLENGE, JOURNAL, MOODBOARD, WISHLIST(Availability.PARTIAL), CLOSET_TOUR, FIRST_LOOK,
    CREATOR(Availability.DEFERRED), SCAN(Availability.DEFERRED), GENESIS(Availability.DEFERRED),
    ROOMS(Availability.DEFERRED), CIRCLES(Availability.DEFERRED), LIVE_STREAM(Availability.DEFERRED),
    COLLAB(Availability.DEFERRED), SWAP(Availability.DEFERRED), DUO(Availability.DEFERRED),
    VOTE(Availability.DEFERRED), STATUS(Availability.DEFERRED), DROPS(Availability.DEFERRED),
    REMIX(Availability.DEFERRED), CONFESS(Availability.DEFERRED), PASSPORT(Availability.DEFERRED);

    public enum Availability { PLANNED, PARTIAL, DEFERRED }

    private final Availability availability;

    MembershipFeature() {
        this(Availability.PLANNED);
    }

    MembershipFeature(Availability availability) {
        this.availability = availability;
    }

    public Availability availability() {
        return availability;
    }

    public boolean isActiveScope() {
        return availability != Availability.DEFERRED;
    }
}
