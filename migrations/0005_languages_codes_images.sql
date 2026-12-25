-- The language of the page for the customer.
ALTER TABLE projects ADD COLUMN language TEXT NOT NULL DEFAULT 'en';
-- 1 means that an agreement also needs a code from an email.
ALTER TABLE projects ADD COLUMN asks_code INTEGER NOT NULL DEFAULT 0;

-- One code for each person and version. The database keeps only its hash.
CREATE TABLE codes (
  person_id TEXT NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  version_id TEXT NOT NULL REFERENCES versions (id) ON DELETE CASCADE,
  hash TEXT NOT NULL,
  -- Wrong codes. After some of them, only a new code works.
  tries INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX codes_person ON codes (person_id, created_at);

-- The name of a picture is the SHA-256 of its bytes. A sent version contains
-- the name, so its hash also protects the pictures.
CREATE TABLE images (
  hash TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  bytes BLOB NOT NULL,
  -- Set by the hourly job when no document, version or template contains the picture.
  unused_since INTEGER
) STRICT;
