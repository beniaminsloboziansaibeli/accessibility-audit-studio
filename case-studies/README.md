# Case studies (T08)

Before/after audits on test shops (no real businesses). Each folder has:

- `ISSUES.md`: every issue found (automated and manual), the fix, and findings that were tool errors.
- `manual-check.md`: the filled-in manual check list (94–103 checkpoints, depending on the page types).
- `SUMMARY.md`: short public summary in English and German (draft until approved).
- `reports/`: final report PDF (DE + EN) with the before/after comparison.
- the fix code (child theme / plugin / Shopify theme), one commit per issue ID.

| Shop | Status | Places before → after |
| --- | --- | --- |
| [woocommerce-storefront](woocommerce-storefront/) | done; manual check 87 pass / 1 fail (content) / 15 n/a | 27 → 0 |
| [shopware](shopware/) | done; manual check 88 pass / 2 fail (content) / 13 n/a | 9 → 0 |
| [dawn](dawn/) | done; manual check 81 pass / 0 fail / 13 n/a | 1 → 0 |

## Running the shops locally (no Docker)

WooCommerce (WordPress Playground, port 9400):

```bash
case-studies/woocommerce-storefront/start.sh
```

The first run installs everything into `site/` (gitignored). To show the fixed version, start once
with `--blueprint activate-child.json`; for the original theme use `activate-parent.json`.

Shopware (PHP built-in server, port 9500; needs MySQL 8.4 in `~/.local/mysql-8.4`):

```bash
case-studies/shopware/start.sh
```

First install: see `shopware/setup.sh`. The fixes plugin is linked into `shop/custom/plugins/`
and switched with `bin/console plugin:activate|deactivate BfsgA11yFixes`; after changing its script
run `bin/console assets:install` and `cache:clear`.

Shopify Dawn (a development store of your own, local preview on port 9292; needs Shopify CLI and a login):

```bash
cd case-studies/dawn && shopify theme dev --store <your-dev-store>.myshopify.com --path theme --host 127.0.0.1 --port 9292
```

The preview serves the local `theme/` files as an unpublished development theme; the store
password is typed by hand when the CLI asks. The live theme is never changed. The `theme/` folder (Dawn
16.2.0 plus the fix commits) is not included in this repository; pull Dawn with `shopify theme pull`.

Then, as for a client:

```bash
pnpm a11y discover <slug> && pnpm a11y scan <slug> --label baseline
```

```bash
pnpm a11y scan <slug> --label after && pnpm a11y report <slug> --lang de,en --compare baseline,after
```
