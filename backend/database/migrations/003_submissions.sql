CREATE TABLE submissions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    problem_id BIGINT NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    language VARCHAR(12) NOT NULL,
    code TEXT NOT NULL,
    verdict VARCHAR(20) NOT NULL,
    passed INT NOT NULL DEFAULT 0,
    total INT NOT NULL DEFAULT 0,
    runtime_ms INT NOT NULL DEFAULT 0,
    error TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX submissions_user_idx ON submissions (user_id, created_at DESC);
CREATE INDEX submissions_problem_idx ON submissions (problem_id, verdict);
