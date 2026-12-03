FROM composer:2 AS dependencies
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --no-progress --optimize-autoloader --classmap-authoritative --no-scripts
COPY src/ src/
RUN composer dump-autoload --no-dev --classmap-authoritative --no-scripts

FROM php:8.4-apache-bookworm
WORKDIR /var/www/html
ENV APP_ENV=prod APP_DEBUG=0
RUN docker-php-ext-install opcache && a2enmod rewrite
COPY --from=dependencies /app/vendor vendor/
COPY config/ config/
COPY docs/mesure-locale.json docs/mesure-locale.json
COPY public/ public/
COPY src/ src/
COPY templates/ templates/
COPY docker/ docker/
RUN install -o www-data ...
RUN install -o www-data -g www-data -d var/cache var/log /var/run/apache2 /var/lock/apache2 \
    && sed -i 's/^Listen 80$/Listen 8080/' /etc/apache2/ports.conf \
    && cp docker/museum.conf /etc/apache2/sites-available/000-default.conf \
    && cp docker/workers.conf /etc/apache2/mods-available/mpm_prefork.conf \
    && cp docker/php.ini /usr/local/etc/php/conf.d/zz-museum.ini

EXPOSE 8080
USER www-data
