-- 001_initial: data model from docs/05-arhitectura-tool.md.
-- Dates are ISO 8601 UTC strings. JSON values are stored as TEXT.

CREATE TABLE project (
  id          INTEGER PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND length(slug) BETWEEN 2 AND 63),
  client_name TEXT,
  url         TEXT NOT NULL,
  platform    TEXT CHECK (platform IN ('shopify', 'woocommerce', 'shopware', 'generic')),
  theme       TEXT,
  language    TEXT NOT NULL DEFAULT 'de' CHECK (length(language) BETWEEN 2 AND 5),
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'delivered', 'monitoring', 'archived')),
  created_at  TEXT NOT NULL
);

CREATE TABLE page (
  id            INTEGER PRIMARY KEY,
  project_id    INTEGER NOT NULL REFERENCES project (id) ON DELETE CASCADE,
  url           TEXT NOT NULL,
  template_type TEXT NOT NULL
                CHECK (template_type IN ('home', 'collection', 'product', 'cart', 'search',
                                         'account', 'cms', 'blog', 'other')),
  source        TEXT NOT NULL CHECK (source IN ('sitemap', 'platform', 'menu', 'manual')),
  UNIQUE (project_id, url)
);

CREATE TABLE scan_run (
  id            INTEGER PRIMARY KEY,
  project_id    INTEGER NOT NULL REFERENCES project (id) ON DELETE CASCADE,
  label         TEXT NOT NULL,
  device        TEXT NOT NULL CHECK (device IN ('desktop', 'mobile')),
  started_at    TEXT NOT NULL,
  tool_versions TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX scan_run_project ON scan_run (project_id, started_at);

CREATE TABLE finding (
  id              INTEGER PRIMARY KEY,
  scan_run_id     INTEGER NOT NULL REFERENCES scan_run (id) ON DELETE CASCADE,
  page_id         INTEGER NOT NULL REFERENCES page (id) ON DELETE CASCADE,
  source          TEXT NOT NULL CHECK (source IN ('axe', 'check', 'manual')),
  rule_id         TEXT NOT NULL,
  wcag_sc         TEXT,
  en301549_clause TEXT,
  impact          TEXT NOT NULL CHECK (impact IN ('minor', 'moderate', 'serious', 'critical')),
  selector        TEXT,
  html_snippet    TEXT,
  screenshot_path TEXT,
  fingerprint     TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open', 'fixed', 'wontfix', 'third-party'))
);
CREATE INDEX finding_scan_run ON finding (scan_run_id);
CREATE INDEX finding_fingerprint ON finding (fingerprint);

CREATE TABLE manual_check (
  id            INTEGER PRIMARY KEY,
  project_id    INTEGER NOT NULL REFERENCES project (id) ON DELETE CASCADE,
  wcag_sc       TEXT NOT NULL,
  template_type TEXT NOT NULL,
  result        TEXT NOT NULL CHECK (result IN ('pass', 'fail', 'na')),
  note          TEXT,
  tester        TEXT,
  tested_at     TEXT NOT NULL
);

CREATE TABLE fix (
  id                  INTEGER PRIMARY KEY,
  finding_fingerprint TEXT NOT NULL,
  platform            TEXT NOT NULL,
  fix_ref             TEXT,
  commit_ref          TEXT,
  note                TEXT
);
CREATE INDEX fix_fingerprint ON fix (finding_fingerprint);

CREATE TABLE lead (
  id               INTEGER PRIMARY KEY,
  email            TEXT NOT NULL,
  url_scanned      TEXT NOT NULL,
  consent_text     TEXT NOT NULL,
  consent_at       TEXT NOT NULL,
  consent_ip       TEXT,
  doi_confirmed_at TEXT,
  source           TEXT NOT NULL
);
