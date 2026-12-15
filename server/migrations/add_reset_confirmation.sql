ALTER TABLE generation_state

    ADD COLUMN reset_candidate_count
        TINYINT UNSIGNED NOT NULL DEFAULT 0,

    ADD COLUMN reset_candidate_start_lkwh
        DECIMAL(15,3) DEFAULT NULL,

    ADD COLUMN reset_candidate_last_lkwh
        DECIMAL(15,3) DEFAULT NULL,

    ADD COLUMN reset_candidate_at
        DATETIME(3) DEFAULT NULL,

    MODIFY COLUMN last_reading_at
        DATETIME(3) DEFAULT NULL;