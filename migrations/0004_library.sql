-- One row. A missing row means that the freelancer changed nothing yet.
CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  terms TEXT NOT NULL DEFAULT '',
  -- The templates that are on in a new project: the names of ours, or ids from the library.
  templates TEXT NOT NULL DEFAULT '["proposal"]' CHECK (json_valid(templates)),
  logo BLOB,
  logo_type TEXT
) STRICT;

-- What the freelancer keeps for other projects. Documents copy it, so a change
-- here never changes a document that already exists.
CREATE TABLE library (
  id TEXT PRIMARY KEY,
  -- "item" is one line of a list, and "part" is any other piece of a document.
  kind TEXT NOT NULL CHECK (kind IN ('template', 'part', 'item')),
  name TEXT NOT NULL,
  -- Only templates have an action.
  action TEXT CHECK ((action IS NULL) = (kind <> 'template')),
  -- Prices are only right in this currency.
  currency TEXT NOT NULL,
  content TEXT NOT NULL CHECK (json_valid(content)),
  revision INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
) STRICT;
