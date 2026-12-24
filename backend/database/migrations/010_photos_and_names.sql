-- avatar is the random name of the photo in its address. A new photo gets a new name, so browsers can keep the old one.
ALTER TABLE users
    ADD COLUMN avatar VARCHAR(64) NOT NULL DEFAULT '',
    ADD COLUMN avatar_image BYTEA,
    ADD COLUMN needs_username BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX users_avatar_idx ON users (avatar) WHERE avatar <> '';

-- These accounts still have the name that Google sign-up generated.
UPDATE users SET needs_username = TRUE WHERE google_id IS NOT NULL AND username ~ '^coder_[0-9a-f]{8}$';
