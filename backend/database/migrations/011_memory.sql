-- 0 means not measured. Answers from before this change are, and their time includes starting the
-- sandbox, so they are left out when answers are compared.
ALTER TABLE submissions ADD COLUMN memory_kb INT NOT NULL DEFAULT 0;

DROP INDEX submissions_speed_idx;
CREATE INDEX submissions_speed_idx ON submissions (problem_id, language, user_id) INCLUDE (runtime_ms, memory_kb)
    WHERE verdict = 'accepted' AND memory_kb > 0;
