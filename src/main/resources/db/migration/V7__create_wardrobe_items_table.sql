CREATE TABLE wardrobe_items (
                                id BIGSERIAL PRIMARY KEY,
                                user_id BIGINT NOT NULL,
                                name VARCHAR(200) NOT NULL,
                                brand VARCHAR(100),
                                category VARCHAR(50) NOT NULL,
                                color VARCHAR(100),
                                size VARCHAR(50),
                                season VARCHAR(50) NOT NULL,
                                purchase_price NUMERIC(12, 2),
                                currency VARCHAR(3),
                                purchase_date DATE,
                                wear_count INTEGER NOT NULL DEFAULT 0,
                                last_worn_at DATE,
                                image_url VARCHAR(1000),
                                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

                                CONSTRAINT fk_wardrobe_item_user
                                    FOREIGN KEY (user_id)
                                        REFERENCES users(id)
                                        ON DELETE CASCADE
);

CREATE INDEX idx_wardrobe_items_user_id
    ON wardrobe_items(user_id);

CREATE INDEX idx_wardrobe_items_category
    ON wardrobe_items(category);

CREATE INDEX idx_wardrobe_items_season
    ON wardrobe_items(season);