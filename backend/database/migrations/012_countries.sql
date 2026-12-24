-- country is an ISO 3166 code such as IN. An empty text means not given.
ALTER TABLE users
    ADD COLUMN country VARCHAR(2) NOT NULL DEFAULT '',
    ADD COLUMN full_name VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN work VARCHAR(80) NOT NULL DEFAULT '',
    ADD COLUMN linkedin VARCHAR(100) NOT NULL DEFAULT '';
