#!/bin/sh
set -e

rm -f /tmp/eatsy-ready

mkdir -p \
    /var/www/html/storage/app/private \
    /var/www/html/storage/app/public/menus \
    /var/www/html/storage/framework/cache/data \
    /var/www/html/storage/framework/sessions \
    /var/www/html/storage/framework/views \
    /var/www/html/storage/logs \
    /var/www/html/bootstrap/cache

chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    echo "[eatsy-app] Running storage:link..."
    php artisan storage:link --no-interaction || true

    echo "[eatsy-app] Running database migrations..."
    php artisan migrate --force --no-interaction

    if [ "${RUN_SEEDER:-false}" = "true" ]; then
        echo "[eatsy-app] Running database seeder..."
        php artisan db:seed --force --no-interaction
    fi

    echo "[eatsy-app] Caching Laravel configuration, routes, and events..."
    php artisan optimize --no-interaction
    chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache
fi

touch /tmp/eatsy-ready

exec "$@"
