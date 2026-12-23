ALTER TABLE users
    ADD COLUMN bio VARCHAR(200) NOT NULL DEFAULT '',
    ADD COLUMN location VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN website VARCHAR(200) NOT NULL DEFAULT '',
    ADD COLUMN github VARCHAR(39) NOT NULL DEFAULT '';

CREATE TABLE notes (
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    problem_id BIGINT NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, problem_id)
);

-- Used to compare an accepted answer with everyone else's.
CREATE INDEX submissions_speed_idx ON submissions (problem_id, language, user_id, runtime_ms) WHERE verdict = 'accepted';
