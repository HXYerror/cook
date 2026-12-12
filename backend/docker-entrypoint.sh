#!/bin/sh
set -eu
node /app/startup-migrations.mjs
exec "$@"
