package com.cartwise.intelligence.membership;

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
class MembershipAssignmentMigrationTest {
    @Autowired
    DataSource dataSource;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void populatedV11UpgradePreservesUsersRolesAndWishlistWithNoPaidBackfill() {
        String schema = "cw_membership_test_" + UUID.randomUUID().toString().replace("-", "");
        try {
            Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema)
                    .target("11").load().migrate();
            Long customer = insertUser(schema, "customer@example.invalid", "CUSTOMER");
            Long admin = insertUser(schema, "admin@example.invalid", "ADMIN");
            jdbc.update("INSERT INTO " + schema + ".wishlist_items (user_id, name, category, currency) VALUES (?, ?, ?, ?)",
                    customer, "Synthetic item", "TOP", "TRY");

            Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema).load().migrate();

            assertEquals(2L, count(schema, "users"));
            assertEquals(1L, count(schema, "wishlist_items"));
            assertEquals("ADMIN", jdbc.queryForObject("SELECT role FROM " + schema + ".users WHERE id = ?", String.class, admin));
            assertEquals("CUSTOMER", jdbc.queryForObject("SELECT role FROM " + schema + ".users WHERE id = ?", String.class, customer));
            assertEquals(0L, count(schema, "membership_assignments"));

            String insert = "INSERT INTO " + schema + ".membership_assignments (user_id, plan) VALUES (?, ?)";
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(insert, customer, "UNKNOWN"));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(insert, customer, null));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(insert, -1L, "BLACK"));
            assertEquals(1, jdbc.update(insert, customer, "PLUS"));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(insert, customer, "BLACK"));
            assertEquals(1, jdbc.update(insert, admin, "ESSENTIAL"));
            jdbc.update("DELETE FROM " + schema + ".users WHERE id = ?", customer);
            assertEquals(1L, count(schema, "membership_assignments"));
            assertEquals("ESSENTIAL", jdbc.queryForObject("SELECT plan FROM " + schema + ".membership_assignments WHERE user_id = ?",
                    String.class, admin));
        } finally {
            jdbc.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    private Long insertUser(String schema, String email, String role) {
        return jdbc.queryForObject("INSERT INTO " + schema
                        + ".users (first_name, last_name, email, password, role) VALUES (?, ?, ?, ?, ?) RETURNING id",
                Long.class, "Membership", "Migration", email, "synthetic-placeholder", role);
    }

    private long count(String schema, String table) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + schema + "." + table, Long.class);
    }
}
