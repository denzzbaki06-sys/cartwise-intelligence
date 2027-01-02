package com.cartwise.intelligence.social;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class SocialMigrationTest {
    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate jdbc;

    @Test
    void populatedV12UpgradePreservesPrivateDataAndDoesNotPublishProfiles() {
        String schema = "cw_social_test_" + UUID.randomUUID().toString().replace("-", "");
        try {
            Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("12").load().migrate();
            long first = insertUser(schema, "first@example.invalid");
            long second = insertUser(schema, "second@example.invalid");
            jdbc.update("INSERT INTO " + schema + ".membership_assignments (user_id, plan) VALUES (?, 'PLUS')", first);
            jdbc.update("INSERT INTO " + schema + ".wishlist_items (user_id, name, category, currency) VALUES (?, ?, ?, ?)",
                    first, "Private synthetic piece", "TOP", "TRY");

            Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load().migrate();
            assertEquals(2, count(schema, "users"));
            assertEquals(1, count(schema, "wishlist_items"));
            assertEquals(1, count(schema, "membership_assignments"));
            assertEquals(0, count(schema, "social_profiles"));
            String profile = "INSERT INTO " + schema + ".social_profiles (user_id, handle, display_name) VALUES (?, ?, ?)";
            jdbc.update(profile, first, "first_style", "First");
            jdbc.update(profile, second, "second_style", "Second");
            assertEquals("PRIVATE", jdbc.queryForObject("SELECT visibility FROM " + schema + ".social_profiles WHERE user_id = ?", String.class, first));
            assertEquals(Boolean.FALSE, jdbc.queryForObject("SELECT discoverable FROM " + schema + ".social_profiles WHERE user_id = ?", Boolean.class, first));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update("UPDATE " + schema + ".social_profiles SET handle = 'first_style' WHERE user_id = ?", second));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update("UPDATE " + schema + ".social_profiles SET handle = 'Bad Handle' WHERE user_id = ?", second));

            String follow = "INSERT INTO " + schema + ".social_follows (follower_id, followed_id, status) VALUES (?, ?, ?)";
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(follow, first, first, "PENDING"));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(follow, first, second, "INVALID"));
            jdbc.update(follow, first, second, "PENDING");
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(follow, first, second, "ACCEPTED"));
            String block = "INSERT INTO " + schema + ".social_blocks (blocker_id, blocked_id) VALUES (?, ?)";
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(block, second, second));
            jdbc.update(block, second, first);
            jdbc.update("DELETE FROM " + schema + ".users WHERE id = ?", first);
            assertEquals(1, count(schema, "social_profiles"));
            assertEquals(0, count(schema, "social_follows"));
            assertEquals(0, count(schema, "social_blocks"));
        } finally {
            jdbc.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    @Test
    void populatedV13UpgradeAddsSafetyWithoutChangingPrivacyRelationshipsOrMemberships() {
        String schema = "cw_safety_test_" + UUID.randomUUID().toString().replace("-", "");
        try {
            Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).target("13").load().migrate();
            long a = insertUser(schema, "safety-a@example.invalid");
            long b = insertUser(schema, "safety-b@example.invalid");
            long reviewer = insertUser(schema, "safety-reviewer@example.invalid");
            String profile = "INSERT INTO " + schema + ".social_profiles (user_id, handle, display_name) VALUES (?, ?, ?)";
            jdbc.update(profile, a, "quiet_a", "Quiet A");
            jdbc.update(profile, b, "quiet_b", "Quiet B");
            jdbc.update("INSERT INTO " + schema + ".social_follows (follower_id, followed_id, status) VALUES (?, ?, 'PENDING')", a,b);
            jdbc.update("INSERT INTO " + schema + ".membership_assignments (user_id, plan) VALUES (?, 'PLUS')", a);
            Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load().migrate();
            assertEquals(2, count(schema, "social_profiles"));
            assertEquals(1, count(schema, "social_follows"));
            assertEquals(1, count(schema, "membership_assignments"));
            assertEquals("PRIVATE", jdbc.queryForObject("SELECT visibility FROM " + schema + ".social_profiles WHERE user_id = ?", String.class, a));
            assertEquals(0, count(schema, "social_mutes"));
            assertEquals(0, count(schema, "social_reports"));
            assertEquals(0, count(schema, "social_action_limits"));

            String mute = "INSERT INTO " + schema + ".social_mutes (muter_id, muted_id) VALUES (?, ?)";
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(mute, a,a));
            jdbc.update(mute, a,b);
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(mute, a,b));
            String report = "INSERT INTO " + schema + ".social_reports (reporter_id, target_id, reason) VALUES (?, ?, ?)";
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(report, a,a,"SPAM"));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(report, a,b,"INVALID"));
            jdbc.update(report, a,b,"SPAM");
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(report, a,b,"HARASSMENT"));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update("UPDATE " + schema + ".social_reports SET status = 'REVIEWED' WHERE reporter_id = ?", a));
            jdbc.update("UPDATE " + schema + ".social_reports SET status = 'REVIEWED', reviewed_at = statement_timestamp(), reviewed_by = ? WHERE reporter_id = ?", reviewer, a);
            jdbc.update(report, a,b,"SPAM");
            assertEquals(2, count(schema, "social_reports"));
            String quota = "INSERT INTO " + schema + ".social_action_limits (user_id, action, window_start, used) VALUES (?, ?, statement_timestamp(), ?)";
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(quota, a,"FOLLOW",0));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(quota, a,"BILLING",1));
            jdbc.update(quota, a,"FOLLOW",1);
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(quota, a,"FOLLOW",2));

            jdbc.update("DELETE FROM " + schema + ".users WHERE id = ?", reviewer);
            assertEquals(1L, jdbc.queryForObject("SELECT COUNT(*) FROM " + schema + ".social_reports WHERE status = 'REVIEWED' AND reviewed_by IS NULL AND reviewed_at IS NOT NULL", Long.class));
            jdbc.update("DELETE FROM " + schema + ".users WHERE id = ?", a);
            assertEquals(0, count(schema, "social_mutes"));
            assertEquals(0, count(schema, "social_reports"));
            assertEquals(0, count(schema, "social_action_limits"));
            assertEquals(0, count(schema, "social_follows"));
            assertEquals(1, count(schema, "social_profiles"));
        } finally {
            jdbc.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    private long insertUser(String schema, String email) {
        return jdbc.queryForObject("INSERT INTO " + schema
                + ".users (first_name, last_name, email, password, role) VALUES (?, ?, ?, ?, ?) RETURNING id",
                Long.class, "Social", "Migration", email, "synthetic-placeholder", "CUSTOMER");
    }
    private long count(String schema, String table) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + schema + "." + table, Long.class);
    }
}
