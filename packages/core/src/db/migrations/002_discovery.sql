-- 002_discovery: platform evidence and robots.txt exceptions (T02).

ALTER TABLE project ADD COLUMN platform_evidence TEXT;

-- Template pages fetched although robots.txt disallows them, covered by the client's
-- written consent. Listed in the report.
CREATE TABLE robots_exception (
  id         INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES project (id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  rule       TEXT NOT NULL,
  reason     TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (project_id, url)
);
