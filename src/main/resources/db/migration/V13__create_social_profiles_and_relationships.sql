-- Opt-in social identity, separate from existing private user/account information.
-- No existing user is backfilled or made discoverable.
CREATE TABLE social_profiles (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    handle VARCHAR(24) NOT NULL UNIQUE,
    display_name VARCHAR(80) NOT NULL CHECK (length(trim(display_name)) > 0),
    bio VARCHAR(300) NOT NULL DEFAULT '',
    visibility VARCHAR(10) NOT NULL DEFAULT 'PRIVATE',
    discoverable BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT social_profile_handle_format CHECK (handle ~ '^[a-z0-9_]{3,24}$'),
    CONSTRAINT social_profile_visibility CHECK (visibility IN ('PRIVATE', 'PUBLIC'))
);

CREATE TABLE social_follows (
    follower_id BIGINT NOT NULL REFERENCES social_profiles(user_id) ON DELETE CASCADE,
    followed_id BIGINT NOT NULL REFERENCES social_profiles(user_id) ON DELETE CASCADE,
    status VARCHAR(10) NOT NULL,
    PRIMARY KEY (follower_id, followed_id),
    CONSTRAINT social_follow_not_self CHECK (follower_id <> followed_id),
    CONSTRAINT social_follow_status CHECK (status IN ('PENDING', 'ACCEPTED'))
);
CREATE INDEX social_follows_recipient_status_idx ON social_follows(followed_id, status, follower_id);

CREATE TABLE social_blocks (
    blocker_id BIGINT NOT NULL REFERENCES social_profiles(user_id) ON DELETE CASCADE,
    blocked_id BIGINT NOT NULL REFERENCES social_profiles(user_id) ON DELETE CASCADE,
    PRIMARY KEY (blocker_id, blocked_id),
    CONSTRAINT social_block_not_self CHECK (blocker_id <> blocked_id)
);
CREATE INDEX social_blocks_recipient_idx ON social_blocks(blocked_id, blocker_id);
