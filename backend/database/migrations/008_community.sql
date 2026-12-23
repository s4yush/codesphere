-- An empty password_hash means the account has no password and signs in with Google.
-- A session only works while its version equals session_version, so raising it ends every session.
ALTER TABLE users
    ADD COLUMN google_id VARCHAR(255) UNIQUE,
    ADD COLUMN session_version INT NOT NULL DEFAULT 0;

CREATE TABLE threads (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    problem_id BIGINT REFERENCES problems (id) ON DELETE CASCADE,
    topic VARCHAR(12) NOT NULL CHECK (topic IN ('general', 'help', 'solution', 'interview', 'feedback')),
    title VARCHAR(150) NOT NULL,
    body TEXT NOT NULL,
    pinned BOOLEAN NOT NULL DEFAULT FALSE,
    locked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    edited_at TIMESTAMPTZ,
    active_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX threads_active_idx ON threads (active_at DESC);
CREATE INDEX threads_problem_idx ON threads (problem_id);
CREATE INDEX threads_user_idx ON threads (user_id);

-- parent_id is only set on replies to a comment. Replies are never nested deeper.
CREATE TABLE comments (
    id BIGSERIAL PRIMARY KEY,
    thread_id BIGINT NOT NULL REFERENCES threads (id) ON DELETE CASCADE,
    parent_id BIGINT REFERENCES comments (id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    edited_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX comments_thread_idx ON comments (thread_id, id);
CREATE INDEX comments_parent_idx ON comments (parent_id);
CREATE INDEX comments_user_idx ON comments (user_id);

CREATE TABLE thread_votes (
    thread_id BIGINT NOT NULL REFERENCES threads (id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    PRIMARY KEY (thread_id, user_id)
);

CREATE TABLE comment_votes (
    comment_id BIGINT NOT NULL REFERENCES comments (id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    PRIMARY KEY (comment_id, user_id)
);

-- Results are not stored: they are the submissions made between started_at and the end.
CREATE TABLE mock_tests (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    level VARCHAR(10) NOT NULL CHECK (level IN ('easy', 'medium', 'hard', 'mixed')),
    minutes INT NOT NULL CHECK (minutes BETWEEN 10 AND 180),
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ends_at TIMESTAMPTZ NOT NULL,
    finished_at TIMESTAMPTZ
);

CREATE INDEX mock_tests_user_idx ON mock_tests (user_id, id DESC);
CREATE UNIQUE INDEX mock_tests_running_idx ON mock_tests (user_id) WHERE finished_at IS NULL;

CREATE TABLE mock_test_problems (
    test_id BIGINT NOT NULL REFERENCES mock_tests (id) ON DELETE CASCADE,
    problem_id BIGINT NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    position INT NOT NULL,
    PRIMARY KEY (test_id, problem_id)
);
