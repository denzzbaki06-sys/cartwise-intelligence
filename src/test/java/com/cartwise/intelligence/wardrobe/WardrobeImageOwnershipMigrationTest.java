package com.cartwise.intelligence.wardrobe;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
class WardrobeImageOwnershipMigrationTest {

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void populatedV10UpgradeBackfillsOnlyUnambiguousCanonicalReferences() {
        // Dedicated, randomly named test schema: do not change the application's tables.
        String schema = "cw_media_test_" + UUID.randomUUID().toString().replace("-", "");
        String unique = "/uploads/wardrobe/" + UUID.randomUUID() + ".png";
        String repeated = "/uploads/wardrobe/" + UUID.randomUUID() + ".jpg";
        String conflict = "/uploads/wardrobe/" + UUID.randomUUID() + ".webp";
        try {
            Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema)
                    .target("10").load().migrate();

            Long first = insertUser(schema, "first@example.invalid");
            Long second = insertUser(schema, "second@example.invalid");
            insertItem(schema, first, unique);
            insertItem(schema, first, repeated);
            insertItem(schema, first, repeated);
            insertItem(schema, first, conflict);
            insertItem(schema, second, conflict);
            insertItem(schema, second, "https://example.invalid/photo.png");
            insertItem(schema, second, "/uploads/wardrobe/noncanonical.png");

            Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema)
                    .load().migrate();

            assertEquals(7L, jdbc.queryForObject("SELECT COUNT(*) FROM " + schema + ".wardrobe_items", Long.class));
            assertEquals(2L, jdbc.queryForObject("SELECT COUNT(*) FROM " + schema + ".wardrobe_image_ownership", Long.class));
            assertEquals(first, owner(schema, unique));
            assertEquals(first, owner(schema, repeated));
            assertEquals(0L, jdbc.queryForObject(
                    "SELECT COUNT(*) FROM " + schema + ".wardrobe_image_ownership WHERE image_url = ?",
                    Long.class, conflict));
        } finally {
            // This schema name is generated in this test and cannot refer to user data.
            jdbc.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    private Long insertUser(String schema, String email) {
        return jdbc.queryForObject("INSERT INTO " + schema
                + ".users (first_name, last_name, email, password, role) VALUES (?, ?, ?, ?, ?) RETURNING id",
                Long.class, "Migration", "Test", email, "synthetic-placeholder", "CUSTOMER");
    }

    private void insertItem(String schema, Long userId, String imageUrl) {
        jdbc.update("INSERT INTO " + schema
                + ".wardrobe_items (user_id, name, category, season, image_url) VALUES (?, ?, ?, ?, ?)",
                userId, "Test garment", "TOP", "SUMMER", imageUrl);
    }

    private Long owner(String schema, String imageUrl) {
        return jdbc.queryForObject("SELECT owner_id FROM " + schema
                + ".wardrobe_image_ownership WHERE image_url = ?", Long.class, imageUrl);
    }
}
