#!/usr/bin/env bash
set -euo pipefail

# L’image Quality Factory fournit Node et Python. Pour le rapport Clover,
# elle doit aussi pouvoir exécuter les tests Symfony avec Xdebug.
if ! command -v composer >/dev/null || ! php -r 'exit(extension_loaded("xdebug") ? 0 : 1);'; then
    apt-get update -qq
    apt-get install -y --no-install-recommends composer php-cli php-xml php-mbstring php-xdebug
fi

composer install --no-interaction --prefer-dist --no-progress
mkdir -p coverage-artifacts/php
XDEBUG_MODE=coverage php tests/php-coverage.php coverage-artifacts/php/clover.xml
