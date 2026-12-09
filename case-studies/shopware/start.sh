#!/bin/sh
# Starts the local Shopware 6 test shop on http://127.0.0.1:9500 (PHP built-in server, no Docker).
# Needs MySQL 8.4 on 127.0.0.1:3306 (official macOS tarball in ~/.local/mysql-8.4) and the
# install from setup.sh in ./shop.
set -e
cd "$(dirname "$0")/shop"
MYSQL="$HOME/.local/mysql-8.4"
if ! "$MYSQL/bin/mysqladmin" -uroot ping >/dev/null 2>&1; then
  "$MYSQL/bin/mysqld" --defaults-file="$MYSQL/my.cnf" >/dev/null 2>&1 &
  sleep 5
fi
PHP_CLI_SERVER_WORKERS=6 exec php -d memory_limit=512M -S 127.0.0.1:9500 -t public ../router.php
