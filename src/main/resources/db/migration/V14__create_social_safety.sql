-- Additive, opt-in social safety. No role or membership changes.
CREATE TABLE social_mutes (
    muter_id BIGINT NOT NULL REFERENCES social_profiles(user_id) ON DELETE CASCADE,
    muted_id BIGINT NOT NULL REFERENCES social_profiles(user_id) ON DELETE CASCADE,
    PRIMARY KEY (muter_id, muted_id),
    CONSTRAINT social_mute_not_self CHECK (muter_id <> muted_id)
);
CREATE INDEX social_mutes_target_idx ON social_mutes(muted_id);

CREATE TABLE social_reports (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporter_id BIGINT NOT NULL REFERENCES social_profiles(user_id) ON DELETE CASCADE,
    target_id BIGINT NOT NULL REFERENCES social_profiles(user_id) ON DELETE CASCADE,
    reason VARCHAR(32) NOT NULL CHECK (reason IN ('SPAM', 'HARASSMENT', 'IMPERSONATION', 'INAPPROPRIATE_PROFILE', 'OTHER')),
    status VARCHAR(16) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'REVIEWED', 'DISMISSED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp(),
    reviewed_at TIMESTAMPTZ,
    reviewed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT social_report_not_self CHECK (reporter_id <> target_id),
    CONSTRAINT social_report_review_state CHECK (
        (status = 'OPEN' AND reviewed_at IS NULL AND reviewed_by IS NULL)
        OR (status IN ('REVIEWED', 'DISMISSED') AND reviewed_at IS NOT NULL)
    )
);
CREATE UNIQUE INDEX social_reports_open_pair_idx ON social_reports(reporter_id, target_id) WHERE status = 'OPEN';
CREATE INDEX social_reports_queue_idx ON social_reports(status, id);
CREATE INDEX social_reports_target_idx ON social_reports(target_id);
CREATE INDEX social_reports_reviewer_idx ON social_reports(reviewed_by);

-- One bounded counter row per acting profile and action, not an event log.
CREATE TABLE social_action_limits (
    user_id BIGINT NOT NULL REFERENCES social_profiles(user_id) ON DELETE CASCADE,
    action VARCHAR(24) NOT NULL CHECK (action IN ('PROFILE_EDIT', 'FOLLOW', 'MUTE', 'REPORT')),
    window_start TIMESTAMPTZ NOT NULL,
    used INTEGER NOT NULL CHECK (used > 0),
    PRIMARY KEY (user_id, action)
);
