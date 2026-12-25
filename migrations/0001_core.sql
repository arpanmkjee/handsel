CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  customer TEXT NOT NULL,
  title TEXT NOT NULL,
  currency TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (json_valid(scope)),
  scope_revision INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE people (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  UNIQUE (project_id, email)
) STRICT;

-- Plan 2 adds the state of a document and its sent versions.
CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  template TEXT NOT NULL,
  title TEXT NOT NULL,
  draft TEXT NOT NULL CHECK (json_valid(draft)),
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX documents_project ON documents (project_id);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
) STRICT, WITHOUT ROWID;

CREATE TABLE sign_in_attempts (
  network_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX sign_in_attempts_network ON sign_in_attempts (network_hash, created_at);
