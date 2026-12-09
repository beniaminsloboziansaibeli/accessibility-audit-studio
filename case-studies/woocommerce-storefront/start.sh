#!/bin/sh
# Starts the local WooCommerce + Storefront test shop on http://127.0.0.1:9400.
# First run: installs WordPress, WooCommerce, Storefront and the sample products into ./site.
# Later runs reuse ./site and mount the child theme (activate once: ./start.sh --blueprint activate-child.json).
# Reset: rm -rf site && ./start.sh
set -e
cd "$(dirname "$0")"
mkdir -p site
if [ -f site/wp-config.php ]; then
  exec npx -y @wp-playground/cli@3.1.66 server --port 9400 \
    --mount-dir-before-install "$PWD/site" /wordpress \
    --mount-dir "$PWD/storefront-child" /wordpress/wp-content/themes/storefront-child \
    --wordpress-install-mode install-from-existing-files "$@"
fi
exec npx -y @wp-playground/cli@3.1.66 server --port 9400 \
  --mount-dir-before-install "$PWD/site" /wordpress \
  --blueprint blueprint.json --blueprint-may-read-adjacent-files
