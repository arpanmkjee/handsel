-- Private texts that a draft is made from: calls, notes and answers of the customer.
CREATE TABLE sources (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('call', 'answers')),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX sources_project ON sources (project_id);

-- The words that prove a line. They are not in the document, so they can never
-- get to the customer, and they go together with their source.
CREATE TABLE quotes (
  source_id TEXT NOT NULL REFERENCES sources (id) ON DELETE CASCADE,
  line_id TEXT NOT NULL,
  words TEXT NOT NULL,
  PRIMARY KEY (line_id, source_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX quotes_source ON quotes (source_id);

-- Answers to questions, ticks in a checklist and the chosen option.
-- They belong to a line, so they stay when a new version comes.
CREATE TABLE answers (
  document_id TEXT NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
  line_id TEXT NOT NULL,
  value TEXT NOT NULL,
  person_name TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (document_id, line_id)
) STRICT, WITHOUT ROWID;

-- The answers at the moment of the agreement. "answers_hash" is their SHA-256.
ALTER TABLE agreements ADD COLUMN answers TEXT NOT NULL DEFAULT '{}';
ALTER TABLE agreements ADD COLUMN answers_hash TEXT NOT NULL DEFAULT '';
