-- What the customer does with a document: sign, agree, answers or complete.
ALTER TABLE documents ADD COLUMN action TEXT NOT NULL DEFAULT 'sign';
-- A new number makes a new personal link, and the old link stops.
ALTER TABLE people ADD COLUMN link_number INTEGER NOT NULL DEFAULT 1;

-- The exact text that was sent. "body" is JSON, and "hash" is its SHA-256.
CREATE TABLE versions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  body TEXT NOT NULL CHECK (json_valid(body)),
  hash TEXT NOT NULL,
  expires_on TEXT,
  -- The draft that it was made from.
  revision INTEGER NOT NULL,
  scope_revision INTEGER NOT NULL,
  sent_at INTEGER NOT NULL,
  UNIQUE (document_id, number)
) STRICT;
CREATE TRIGGER versions_fixed BEFORE UPDATE ON versions
BEGIN
  SELECT RAISE(ABORT, 'A sent version never changes.');
END;

-- The customer said no, or the freelancer took the version back.
CREATE TABLE closures (
  version_id TEXT PRIMARY KEY REFERENCES versions (id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('declined', 'withdrawn')),
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
  -- The version that the customer read.
  version_number INTEGER NOT NULL,
  person_id TEXT REFERENCES people (id) ON DELETE SET NULL,
  person_name TEXT NOT NULL,
  line_id TEXT NOT NULL,
  -- The words of the line at that time.
  line_text TEXT NOT NULL,
  body TEXT NOT NULL,
  wants_change INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  reply TEXT,
  -- "accepted" is a promise: the next version must come before an agreement.
  result TEXT CHECK (result IN ('accepted', 'kept', 'answered')),
  replied_version INTEGER,
  replied_at INTEGER
) STRICT;
CREATE INDEX comments_document ON comments (document_id, created_at);

-- The permanent record. It has no connection to other tables, so it stays
-- when the project is deleted.
CREATE TABLE agreements (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL UNIQUE,
  version_number INTEGER NOT NULL,
  action TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL,
  -- How the person proved who they are.
  proof TEXT NOT NULL,
  body TEXT NOT NULL,
  hash TEXT NOT NULL,
  agreed_at INTEGER NOT NULL
) STRICT;
CREATE TRIGGER agreements_fixed BEFORE UPDATE ON agreements
BEGIN
  SELECT RAISE(ABORT, 'An agreement never changes.');
END;
CREATE TRIGGER agreements_kept BEFORE DELETE ON agreements
BEGIN
  SELECT RAISE(ABORT, 'An agreement is never deleted.');
END;
