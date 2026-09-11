CREATE TABLE monthly_budgets (
                                 id BIGSERIAL PRIMARY KEY,
                                 user_id BIGINT NOT NULL,
                                 year INTEGER NOT NULL,
                                 month INTEGER NOT NULL,
                                 amount NUMERIC(12, 2) NOT NULL,
                                 currency VARCHAR(3) NOT NULL,
                                 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

                                 CONSTRAINT fk_monthly_budget_user
                                     FOREIGN KEY (user_id)
                                         REFERENCES users(id)
                                         ON DELETE CASCADE,

                                 CONSTRAINT uq_monthly_budget
                                     UNIQUE (user_id, year, month)
);

CREATE INDEX idx_monthly_budgets_user_id
    ON monthly_budgets(user_id);