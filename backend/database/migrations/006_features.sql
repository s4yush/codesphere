ALTER TABLE users
    ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN blocked BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE users SET email_verified = TRUE WHERE role = 'admin';

CREATE TABLE auth_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind VARCHAR(10) NOT NULL CHECK (kind IN ('verify', 'reset')),
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX auth_tokens_user_idx ON auth_tokens (user_id, kind);

ALTER TABLE problems
    ADD COLUMN hint TEXT NOT NULL DEFAULT '',
    ADD COLUMN editorial TEXT NOT NULL DEFAULT '';

CREATE TABLE bookmarks (
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    problem_id BIGINT NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, problem_id)
);

CREATE TABLE comments (
    id BIGSERIAL PRIMARY KEY,
    problem_id BIGINT NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX comments_problem_idx ON comments (problem_id, created_at DESC);
CREATE INDEX comments_recent_idx ON comments (created_at DESC);

CREATE TABLE roadmaps (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(80) NOT NULL UNIQUE,
    title VARCHAR(120) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    position INT NOT NULL DEFAULT 0
);

CREATE TABLE roadmap_items (
    roadmap_id INT NOT NULL REFERENCES roadmaps (id) ON DELETE CASCADE,
    problem_id BIGINT NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    position INT NOT NULL,
    PRIMARY KEY (roadmap_id, problem_id)
);

CREATE TABLE contests (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(160) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (ends_at > starts_at)
);

CREATE TABLE contest_problems (
    contest_id BIGINT NOT NULL REFERENCES contests (id) ON DELETE CASCADE,
    problem_id BIGINT NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    position INT NOT NULL,
    PRIMARY KEY (contest_id, problem_id)
);

CREATE TABLE contest_entries (
    contest_id BIGINT NOT NULL REFERENCES contests (id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (contest_id, user_id)
);

CREATE TABLE mock_tests (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    duration_minutes INT NOT NULL CHECK (duration_minutes BETWEEN 10 AND 180),
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ
);

CREATE INDEX mock_tests_user_idx ON mock_tests (user_id, started_at DESC);

CREATE TABLE mock_problems (
    mock_id BIGINT NOT NULL REFERENCES mock_tests (id) ON DELETE CASCADE,
    problem_id BIGINT NOT NULL REFERENCES problems (id) ON DELETE CASCADE,
    position INT NOT NULL,
    PRIMARY KEY (mock_id, problem_id)
);

ALTER TABLE submissions
    ADD COLUMN contest_id BIGINT REFERENCES contests (id) ON DELETE SET NULL,
    ADD COLUMN mock_id BIGINT REFERENCES mock_tests (id) ON DELETE SET NULL;

CREATE INDEX submissions_contest_idx ON submissions (contest_id) WHERE contest_id IS NOT NULL;
CREATE INDEX submissions_mock_idx ON submissions (mock_id) WHERE mock_id IS NOT NULL;

INSERT INTO roadmaps (slug, title, description, position)
VALUES ('dsa-basics', 'DSA Basics', 'Start here. Strings and stacks, one step at a time.', 1);

INSERT INTO roadmap_items (roadmap_id, problem_id, position)
SELECT r.id, p.id, v.position
FROM roadmaps r
JOIN (VALUES ('reverse-a-string', 1), ('valid-parentheses', 2)) AS v (slug, position) ON TRUE
JOIN problems p ON p.slug = v.slug
WHERE r.slug = 'dsa-basics';
