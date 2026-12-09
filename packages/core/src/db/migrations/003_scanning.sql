-- 003_scanning: per-project cookie banner selector and scan run details (T03).

ALTER TABLE project ADD COLUMN cookie_selector TEXT;

-- axe "incomplete" results (need manual review, T07) and how the cookie banner was handled.
ALTER TABLE scan_run ADD COLUMN incomplete_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE scan_run ADD COLUMN cookie_banner TEXT;
