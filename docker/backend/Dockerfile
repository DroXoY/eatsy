# syntax=docker/dockerfile:1

FROM php:8.4-fpm-alpine

COPY --from=mlocati/php-extension-installer:2 /usr/bin/install-php-extensions /usr/local/bin/
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer

RUN install-php-extensions \
    pdo_mysql \
    mbstring \
    pcntl \
    bcmath \
    intl \
    zip \
    opcache \
    gd \
    exif

WORKDIR /var/www/html

COPY docker/backend/php.ini /usr/local/etc/php/conf.d/99-eatsy.ini
COPY docker/backend/entrypoint.sh /usr/local/bin/eatsy-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/eatsy-entrypoint.sh \
    && chmod +x /usr/local/bin/eatsy-entrypoint.sh

# Install PHP dependencies first for Docker layer caching
COPY backend/composer.json backend/composer.lock ./
RUN composer install \
    --no-dev \
    --no-interaction \
    --no-progress \
    --no-scripts \
    --prefer-dist \
    --optimize-autoloader

# Copy Laravel application source
COPY backend/ ./

RUN mkdir -p \
        storage/app/private \
        storage/app/public/menus \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        bootstrap/cache \
    && composer dump-autoload --no-dev --optimize --classmap-authoritative \
    && chown -R www-data:www-data storage bootstrap/cache

EXPOSE 9000

ENTRYPOINT ["/usr/local/bin/eatsy-entrypoint.sh"]
CMD ["php-fpm"]
