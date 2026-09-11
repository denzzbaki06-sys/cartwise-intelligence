CREATE TABLE purchases (
                           id BIGSERIAL PRIMARY KEY,

                           user_id BIGINT NOT NULL,

                           name VARCHAR(200) NOT NULL,
                           brand VARCHAR(100),

                           category VARCHAR(50) NOT NULL,

                           price NUMERIC(12, 2) NOT NULL,
                           currency VARCHAR(3) NOT NULL,

                           purchased_at DATE NOT NULL,

                           created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

                           CONSTRAINT fk_purchase_user
                               FOREIGN KEY (user_id)
                                   REFERENCES users(id)
                                   ON DELETE CASCADE
);

CREATE INDEX idx_purchases_user_id
    ON purchases(user_id);

CREATE INDEX idx_purchases_purchased_at
    ON purchases(purchased_at);

CREATE INDEX idx_purchases_user_date
    ON purchases(user_id, purchased_at);