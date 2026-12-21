#!/bin/sh
set -e

PORT="${PORT:-80}"

# Render requires the app to listen on $PORT
# ONLYOFFICE Document Server runs nginx on port 80 by default
sed -i "s/listen 80 /listen $PORT /g; s/listen 80;/listen $PORT;/g" /etc/nginx/includes/*-common.conf 2>/dev/null || true
sed -i "s/listen 80 /listen $PORT /g; s/listen 80;/listen $PORT;/g" /etc/nginx/conf.d/* 2>/dev/null || true
sed -i "s/listen 80 /listen $PORT /g; s/listen 80;/listen $PORT;/g" /etc/nginx/sites-enabled/* 2>/dev/null || true

# Start the original ONLYOFFICE entrypoint
exec /entrypoint.sh "$@"
