package com.cartwise.intelligence.wardrobe;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class WardrobeImageOwnershipRepository {

    private final JdbcTemplate jdbcTemplate;

    public WardrobeImageOwnershipRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    // Insert-only ownership: replacing a wardrobe photo cannot transfer an
    // existing object's ownership to another user.
    public void register(String imageUrl, Long userId) {
        jdbcTemplate.update(
                "INSERT INTO wardrobe_image_ownership (image_url, owner_id) VALUES (?, ?)",
                imageUrl, userId
        );
    }

    public boolean belongsTo(String imageUrl, Long userId) {
        return Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM wardrobe_image_ownership WHERE image_url = ? AND owner_id = ?)",
                Boolean.class, imageUrl, userId
        ));
    }
}
