-- People can hide what someone writes, and tell the administrators about posts and profiles that break the rules.
CREATE TABLE user_blocks (
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    blocked_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, blocked_id),
    CHECK (user_id <> blocked_id)
);

CREATE INDEX user_blocks_blocked_idx ON user_blocks (blocked_id);

-- A report is about exactly one thing. It disappears together with what it is about.
CREATE TABLE reports (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    thread_id BIGINT REFERENCES threads (id) ON DELETE CASCADE,
    comment_id BIGINT REFERENCES comments (id) ON DELETE CASCADE,
    person_id BIGINT REFERENCES users (id) ON DELETE CASCADE,
    reason VARCHAR(10) NOT NULL CHECK (reason IN ('spam', 'abuse', 'sexual', 'illegal', 'other')),
    note VARCHAR(500) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (num_nonnulls(thread_id, comment_id, person_id) = 1)
);

CREATE UNIQUE INDEX reports_thread_idx ON reports (thread_id, user_id);
CREATE UNIQUE INDEX reports_comment_idx ON reports (comment_id, user_id);
CREATE UNIQUE INDEX reports_person_idx ON reports (person_id, user_id);
CREATE INDEX reports_user_idx ON reports (user_id);
