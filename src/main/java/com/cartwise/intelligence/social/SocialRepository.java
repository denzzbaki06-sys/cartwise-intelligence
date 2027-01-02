package com.cartwise.intelligence.social;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.social.SocialModels.ProfileSummary;
import com.cartwise.intelligence.social.SocialPrivacy.FollowStatus;
import com.cartwise.intelligence.social.SocialPrivacy.Visibility;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
@Profile("!prod")
@ConditionalOnProperty(prefix = "app.social", name = "enabled", havingValue = "true")
public class SocialRepository {
    private final JdbcTemplate jdbc;

    record ProfileRow(long userId, String handle, String displayName, String bio,
                      Visibility visibility, boolean discoverable) {}

    private static final RowMapper<ProfileRow> PROFILE = (rs, index) -> new ProfileRow(
            rs.getLong("user_id"), rs.getString("handle"), rs.getString("display_name"),
            rs.getString("bio"), Visibility.valueOf(rs.getString("visibility")), rs.getBoolean("discoverable"));
    private static final RowMapper<ProfileSummary> SUMMARY = (rs, index) ->
            new ProfileSummary(rs.getString("handle"), rs.getString("display_name"));

    public SocialRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    long accountId(String email) {
        return jdbc.query("SELECT id FROM users WHERE email = ?", (rs, row) -> rs.getLong("id"), email)
                .stream().findFirst().orElseThrow(() -> new ResourceNotFoundException("Account not found"));
    }

    Optional<ProfileRow> byUser(long userId) {
        return jdbc.query("SELECT * FROM social_profiles WHERE user_id = ?", PROFILE, userId).stream().findFirst();
    }

    Optional<ProfileRow> byHandle(String handle) {
        return jdbc.query("SELECT * FROM social_profiles WHERE handle = ?", PROFILE, handle).stream().findFirst();
    }

    /** All mutations lock existing user rows in canonical ID order. */
    void lockAccount(long id) {
        var ids = jdbc.query("SELECT id FROM users WHERE id = ? FOR UPDATE", (rs, row) -> rs.getLong("id"), id);
        if (ids.size() != 1) throw new ResourceNotFoundException("Account not found");
    }

    void lockPair(long first, long second) {
        var ids = jdbc.query("SELECT id FROM users WHERE id IN (?, ?) ORDER BY id FOR UPDATE",
                (rs, row) -> rs.getLong("id"), first, second);
        if (ids.size() != 2) throw new ResourceNotFoundException("Profile not found");
    }

    void upsert(ProfileRow row) {
        jdbc.update("""
                INSERT INTO social_profiles (user_id, handle, display_name, bio, visibility, discoverable)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (user_id) DO UPDATE SET handle = EXCLUDED.handle,
                    display_name = EXCLUDED.display_name, bio = EXCLUDED.bio,
                    visibility = EXCLUDED.visibility, discoverable = EXCLUDED.discoverable
                """, row.userId(), row.handle(), row.displayName(), row.bio(), row.visibility().name(), row.discoverable());
    }

    FollowStatus follow(long follower, long followed) {
        return jdbc.query("SELECT status FROM social_follows WHERE follower_id = ? AND followed_id = ?",
                (rs, row) -> FollowStatus.valueOf(rs.getString("status")), follower, followed).stream()
                .findFirst().orElse(null);
    }

    boolean related(long first, long second) {
        return exists("""
                SELECT EXISTS (SELECT 1 FROM social_follows
                WHERE (follower_id = ? AND followed_id = ?) OR (follower_id = ? AND followed_id = ?))
                """, first, second, second, first);
    }

    boolean blocked(long first, long second) {
        return exists("""
                SELECT EXISTS (SELECT 1 FROM social_blocks
                WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?))
                """, first, second, second, first);
    }

    boolean ownBlock(long blocker, long blocked) {
        return exists("SELECT EXISTS (SELECT 1 FROM social_blocks WHERE blocker_id = ? AND blocked_id = ?)", blocker, blocked);
    }

    void addFollow(long follower, long followed, FollowStatus status) {
        jdbc.update("INSERT INTO social_follows (follower_id, followed_id, status) VALUES (?, ?, ?)",
                follower, followed, status.name());
    }

    void acceptFollow(long follower, long followed) {
        jdbc.update("UPDATE social_follows SET status = 'ACCEPTED' WHERE follower_id = ? AND followed_id = ? AND status = 'PENDING'",
                follower, followed);
    }

    void removeFollow(long follower, long followed) {
        jdbc.update("DELETE FROM social_follows WHERE follower_id = ? AND followed_id = ?", follower, followed);
    }

    void addBlock(long blocker, long blocked) {
        jdbc.update("INSERT INTO social_blocks (blocker_id, blocked_id) VALUES (?, ?) ON CONFLICT DO NOTHING", blocker, blocked);
        jdbc.update("""
                DELETE FROM social_follows WHERE (follower_id = ? AND followed_id = ?)
                    OR (follower_id = ? AND followed_id = ?)
                """, blocker, blocked, blocked, blocker);
    }

    void removeBlock(long blocker, long blocked) {
        jdbc.update("DELETE FROM social_blocks WHERE blocker_id = ? AND blocked_id = ?", blocker, blocked);
    }

    long followers(long userId) {
        return jdbc.queryForObject("""
                SELECT COUNT(*) FROM social_follows f WHERE f.followed_id = ? AND f.status = 'ACCEPTED'
                AND NOT EXISTS (SELECT 1 FROM social_blocks b
                    WHERE (b.blocker_id = f.follower_id AND b.blocked_id = f.followed_id)
                       OR (b.blocker_id = f.followed_id AND b.blocked_id = f.follower_id))
                """, Long.class, userId);
    }

    long following(long userId) {
        return jdbc.queryForObject("""
                SELECT COUNT(*) FROM social_follows f WHERE f.follower_id = ? AND f.status = 'ACCEPTED'
                AND NOT EXISTS (SELECT 1 FROM social_blocks b
                    WHERE (b.blocker_id = f.follower_id AND b.blocked_id = f.followed_id)
                       OR (b.blocker_id = f.followed_id AND b.blocked_id = f.follower_id))
                """, Long.class, userId);
    }

    List<ProfileSummary> requests(long userId) {
        return requests(userId, "", 100);
    }

    List<ProfileSummary> requests(long userId, String after, int limit) {
        // Cursor uses the same stable handle ordering as the legacy list.
        return jdbc.query("""
                SELECT p.handle, p.display_name FROM social_follows f
                JOIN social_profiles p ON p.user_id = f.follower_id
                WHERE f.followed_id = ? AND f.status = 'PENDING'
                AND NOT EXISTS (SELECT 1 FROM social_blocks b
                    WHERE (b.blocker_id = f.follower_id AND b.blocked_id = f.followed_id)
                       OR (b.blocker_id = f.followed_id AND b.blocked_id = f.follower_id))
                AND p.handle > ? ORDER BY p.handle LIMIT ?
                """, SUMMARY, userId, after, limit);
    }

    List<ProfileSummary> acceptedFollowers(long userId) {
        return acceptedFollowers(userId, "", 100);
    }

    List<ProfileSummary> acceptedFollowers(long userId, String after, int limit) {
        return jdbc.query("""
                SELECT p.handle, p.display_name FROM social_follows f
                JOIN social_profiles p ON p.user_id = f.follower_id
                WHERE f.followed_id = ? AND f.status = 'ACCEPTED'
                AND NOT EXISTS (SELECT 1 FROM social_blocks b
                    WHERE (b.blocker_id = f.follower_id AND b.blocked_id = f.followed_id)
                       OR (b.blocker_id = f.followed_id AND b.blocked_id = f.follower_id))
                AND p.handle > ? ORDER BY p.handle LIMIT ?
                """, SUMMARY, userId, after, limit);
    }

    List<ProfileSummary> acceptedFollowing(long userId) {
        return acceptedFollowing(userId, "", 100);
    }

    List<ProfileSummary> acceptedFollowing(long userId, String after, int limit) {
        return jdbc.query("""
                SELECT p.handle, p.display_name FROM social_follows f
                JOIN social_profiles p ON p.user_id = f.followed_id
                WHERE f.follower_id = ? AND f.status = 'ACCEPTED'
                AND NOT EXISTS (SELECT 1 FROM social_blocks b
                    WHERE (b.blocker_id = f.follower_id AND b.blocked_id = f.followed_id)
                       OR (b.blocker_id = f.followed_id AND b.blocked_id = f.follower_id))
                AND p.handle > ? ORDER BY p.handle LIMIT ?
                """, SUMMARY, userId, after, limit);
    }

    List<ProfileSummary> blocks(long userId) {
        return blocks(userId, "", 100);
    }

    List<ProfileSummary> blocks(long userId, String after, int limit) {
        return jdbc.query("""
                -- Keep the legacy ProfileSummary string contract without exposing
                -- updated profile details across an active block.
                SELECT p.handle, p.handle AS display_name FROM social_blocks b
                JOIN social_profiles p ON p.user_id = b.blocked_id
                WHERE b.blocker_id = ? AND p.handle > ? ORDER BY p.handle LIMIT ?
                """, SUMMARY, userId, after, limit);
    }

    private boolean exists(String sql, Object... args) {
        return Boolean.TRUE.equals(jdbc.queryForObject(sql, Boolean.class, args));
    }
}
