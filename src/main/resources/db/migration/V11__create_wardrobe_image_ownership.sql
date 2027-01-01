CREATE TABLE wardrobe_image_ownership (
    image_url VARCHAR(1000) PRIMARY KEY,
    owner_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_wardrobe_image_ownership_owner
    ON wardrobe_image_ownership(owner_id);

-- Backfill only canonical historical uploads with an unambiguous owner.
-- Conflicting or non-canonical links are never given ownership automatically.
INSERT INTO wardrobe_image_ownership (image_url, owner_id)
SELECT image_url, MIN(user_id)
FROM wardrobe_items
WHERE image_url ~ '^/uploads/wardrobe/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|png|webp)$'
GROUP BY image_url
HAVING COUNT(DISTINCT user_id) = 1;
