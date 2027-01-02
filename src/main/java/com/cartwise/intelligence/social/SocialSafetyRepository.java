package com.cartwise.intelligence.social;

import com.cartwise.intelligence.social.SocialModels.ProfileSummary;
import com.cartwise.intelligence.social.SocialSafetyModels.ReportCard;
import com.cartwise.intelligence.social.SocialSafetyPolicy.Action;
import com.cartwise.intelligence.social.SocialSafetyPolicy.ReportReason;
import com.cartwise.intelligence.social.SocialSafetyPolicy.ReviewDecision;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
@Profile("!prod")
@ConditionalOnProperty(prefix = "app.social", name = "enabled", havingValue = "true")
public class SocialSafetyRepository {
    private final JdbcTemplate jdbc;

    public SocialSafetyRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** Atomic per-profile fixed UTC-hour budget. Must share the caller's mutation transaction. */
    boolean consume(long actor, Action action) {
        return !jdbc.query("""
                INSERT INTO social_action_limits (user_id, action, window_start, used)
                VALUES (?, ?, date_trunc('hour', statement_timestamp(), 'UTC'), 1)
                ON CONFLICT (user_id, action) DO UPDATE
                SET window_start = EXCLUDED.window_start,
                    used = CASE WHEN social_action_limits.window_start < EXCLUDED.window_start
                                THEN 1 ELSE social_action_limits.used + 1 END
                WHERE social_action_limits.window_start < EXCLUDED.window_start
                    OR (social_action_limits.window_start = EXCLUDED.window_start AND social_action_limits.used < ?)
                RETURNING used
                """, (rs, row) -> rs.getInt(1), actor, action.name(), action.hourlyLimit()).isEmpty();
    }

    boolean ownMute(long actor, long target) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM social_mutes WHERE muter_id = ? AND muted_id = ?)
                """, Boolean.class, actor, target));
    }

    void addMute(long actor, long target) {
        jdbc.update("INSERT INTO social_mutes (muter_id, muted_id) VALUES (?, ?) ON CONFLICT DO NOTHING", actor, target);
    }

    void removeMute(long actor, long target) {
        jdbc.update("DELETE FROM social_mutes WHERE muter_id = ? AND muted_id = ?", actor, target);
    }

    List<ProfileSummary> mutes(long actor, String after, int limit) {
        return jdbc.query("""
                SELECT p.handle, CASE WHEN NOT EXISTS (
                    SELECT 1 FROM social_blocks b
                    WHERE (b.blocker_id = m.muter_id AND b.blocked_id = m.muted_id)
                       OR (b.blocker_id = m.muted_id AND b.blocked_id = m.muter_id)
                ) AND (p.discoverable OR EXISTS (
                    SELECT 1 FROM social_follows f
                    WHERE (f.follower_id = m.muter_id AND f.followed_id = m.muted_id)
                       OR (f.follower_id = m.muted_id AND f.followed_id = m.muter_id)
                )) THEN p.display_name ELSE NULL END AS display_name
                FROM social_mutes m
                JOIN social_profiles p ON p.user_id = m.muted_id
                WHERE m.muter_id = ? AND p.handle > ?
                ORDER BY p.handle LIMIT ?
                """, (rs, row) -> new ProfileSummary(rs.getString(1), rs.getString(2)), actor, after, limit);
    }

    boolean openReport(long actor, long target) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM social_reports WHERE reporter_id = ? AND target_id = ? AND status = 'OPEN')
                """, Boolean.class, actor, target));
    }

    void addReport(long actor, long target, ReportReason reason) {
        jdbc.update("INSERT INTO social_reports (reporter_id, target_id, reason) VALUES (?, ?, ?)", actor, target, reason.name());
    }

    boolean isAdmin(long actor) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM users WHERE id = ? AND role = 'ADMIN')",
                Boolean.class, actor));
    }

    List<ReportCard> openReports(long after, int fetchSize) {
        return jdbc.query("""
                SELECT r.id, p.handle, r.reason, r.created_at
                FROM social_reports r JOIN social_profiles p ON p.user_id = r.target_id
                WHERE r.status = 'OPEN' AND r.id > ? ORDER BY r.id LIMIT ?
                """, (rs, row) -> new ReportCard(rs.getLong(1), rs.getString(2),
                ReportReason.valueOf(rs.getString(3)), rs.getTimestamp(4).toInstant()), after, fetchSize);
    }

    boolean review(long reportId, long actor, ReviewDecision decision) {
        return jdbc.update("""
                UPDATE social_reports SET status = ?, reviewed_at = statement_timestamp(), reviewed_by = ?
                WHERE id = ? AND status = 'OPEN'
                """, decision.name(), actor, reportId) == 1;
    }
}
