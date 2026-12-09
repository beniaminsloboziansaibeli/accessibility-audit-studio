#!/bin/sh
# One-time install of the Shopware 6 test shop into ./shop (gitignored).
# Prerequisites: PHP 8.2-8.5 with intl, gd, zip, pdo_mysql, sodium; Composer; MySQL 8.4 running
# with a user "shopware" that may create the database "shopware".
# Usage: DATABASE_URL=mysql://shopware:<password>@127.0.0.1:3306/shopware ./setup.sh
set -e
cd "$(dirname "$0")"
: "${DATABASE_URL:?set DATABASE_URL}"
export COMPOSER_MEMORY_LIMIT=-1
composer create-project shopware/production:6.7.16.2 shop --no-interaction
cd shop
cat > .env.local <<ENV
APP_ENV=prod
APP_URL=http://127.0.0.1:9500
DATABASE_URL=$DATABASE_URL
MAILER_DSN=null://null
OPENSEARCH_URL=
SHOPWARE_ES_ENABLED=0
LOCK_DSN=flock
ENV
chmod 600 .env.local
php -d memory_limit=-1 bin/console system:install --basic-setup --create-database \
  --shop-locale=de-DE --shop-currency=EUR --shop-name="Test Shop (Shopware)" --no-interaction
# Official Shopware demo data (products with variants, categories, CMS pages).
composer require swag/demo-data:2.1.0 --no-interaction
php -d memory_limit=-1 bin/console plugin:refresh
php -d memory_limit=-1 bin/console plugin:install --activate SwagPlatformDemoData
# Accessibility fixes plugin (this repo), linked into custom/plugins.
ln -sfn "$(cd ../BfsgA11yFixes && pwd)" custom/plugins/BfsgA11yFixes
php -d memory_limit=-1 bin/console plugin:refresh
php -d memory_limit=-1 bin/console plugin:install --activate BfsgA11yFixes
php -d memory_limit=-1 bin/console assets:install
php -d memory_limit=-1 bin/console theme:compile
php -d memory_limit=-1 bin/console cache:clear
