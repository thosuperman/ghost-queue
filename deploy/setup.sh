#!/bin/bash
# One-time (idempotent) setup of the Ghost Queue site on the existing demo server, next to the Dry Run site.
# Needs nginx, certbot and /var/www/letsencrypt (Dry Run's bootstrap.sh installs them), and DNS that already points here.
#   sudo bash setup.sh      run on the server, from a copy of this folder
# Adds its own files only. If nginx rejects the configuration, the new site is unlinked and nothing is reloaded.
set -euo pipefail
HOST=ghostqueue.hayaix.tech
HERE=$(cd "$(dirname "$0")" && pwd)
AVAILABLE=/etc/nginx/sites-available/ghostqueue.conf
ENABLED=/etc/nginx/sites-enabled/ghostqueue.conf
[ "$(id -u)" = 0 ] || { echo "run with sudo"; exit 1; }

apply() {
  ln -sfn "$AVAILABLE" "$ENABLED"
  if ! nginx -t -q; then rm -f "$ENABLED"; echo "nginx rejected the site; it was removed again"; exit 1; fi
  systemctl reload nginx
}

install -d -o ubuntu -g www-data -m 0755 /srv/ghostqueue /srv/ghostqueue/releases
install -m 0644 "$HERE/nginx/ghostqueue-headers.conf" /etc/nginx/snippets/ghostqueue-headers.conf
if [ ! -f "/etc/letsencrypt/live/$HOST/fullchain.pem" ]; then
  install -m 0644 "$HERE/nginx/ghostqueue-http.conf" "$AVAILABLE"
  apply
  certbot certonly --webroot -w /var/www/letsencrypt -d "$HOST" --non-interactive
fi
cat "$HERE/nginx/ghostqueue-http.conf" "$HERE/nginx/ghostqueue-https.conf" > "$AVAILABLE"
apply
echo "== site ready: $HOST"
