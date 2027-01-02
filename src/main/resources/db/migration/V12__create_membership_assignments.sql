-- Additive, owner-keyed membership assignment. Absence resolves to Essential.
-- No billing provider, backfill, default paid assignment or change to users.role.
CREATE TABLE membership_assignments (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    plan VARCHAR(20) NOT NULL,
    CONSTRAINT membership_assignment_valid_plan
        CHECK (plan IN ('ESSENTIAL', 'PLUS', 'ELITE', 'BLACK'))
);
