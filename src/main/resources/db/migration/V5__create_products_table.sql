CREATE TABLE products (
                          id BIGSERIAL PRIMARY KEY,
                          name VARCHAR(200) NOT NULL,
                          brand VARCHAR(100),
                          category VARCHAR(50) NOT NULL,
                          color VARCHAR(100),
                          current_price NUMERIC(12, 2),
                          currency VARCHAR(3),
                          image_url VARCHAR(1000),
                          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_products_category
    ON products(category);

CREATE INDEX idx_products_brand
    ON products(brand);