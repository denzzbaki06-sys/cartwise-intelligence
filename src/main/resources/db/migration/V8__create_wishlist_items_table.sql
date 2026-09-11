CREATE TABLE wishlist_items (
                                id BIGSERIAL PRIMARY KEY,
                                user_id BIGINT NOT NULL,
                                name VARCHAR(200) NOT NULL,
                                brand VARCHAR(100),
                                category VARCHAR(50) NOT NULL,
                                color VARCHAR(100),
                                target_price NUMERIC(12, 2),
                                current_price NUMERIC(12, 2),
                                currency VARCHAR(3),
                                product_url VARCHAR(1000),
                                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

                                CONSTRAINT fk_wishlist_user
                                    FOREIGN KEY (user_id)
                                        REFERENCES users(id)
                                        ON DELETE CASCADE
);

CREATE INDEX idx_wishlist_user_id
    ON wishlist_items(user_id);