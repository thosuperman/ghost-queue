#!/bin/bash
# Build Ghost Queue and publish it as a new release.
#   deploy/deploy.sh                 build, upload, switch, verify (rolls back if the check fails)
#   deploy/deploy.sh --rollback      switch back to the previous release
# Environment: GQ_SSH (default ubuntu@dryrun.hayaix.tech, the same server), GQ_KEY (default ~/.ssh/dryrun-demo.pem)
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
HOST=ghostqueue.hayaix.tech
SSH=(ssh -i "${GQ_KEY:-$HOME/.ssh/dryrun-demo.pem}" -o IdentitiesOnly=yes "${GQ_SSH:-ubuntu@dryrun.hayaix.tech}")

switch() { "${SSH[@]}" "cd /srv/ghostqueue && ln -sfn 'releases/$1' current.new && mv -T current.new current"; }

if [ "${1:-}" = --rollback ]; then
  prev=$("${SSH[@]}" 'cd /srv/ghostqueue && now=$(basename "$(readlink current)") && ls -1 releases | sort -r | grep -A1 -x "$now" | sed -n 2p')
  [ -n "$prev" ] || { echo "no previous release"; exit 1; }
  switch "$prev"; echo "rolled back to $prev"; exit 0
fi

(cd "$ROOT" && npm ci --silent && npm run build --silent)
DIST=$ROOT/dist
if find "$DIST" -name '*.map' -o -name '.*' -type f | grep -q .; then echo "refusing: unexpected files in dist"; exit 1; fi

REL=$(date -u +%Y%m%dT%H%M%SZ)-$(git -C "$ROOT" rev-parse --short HEAD)
echo "== upload $REL"
COPYFILE_DISABLE=1 tar --no-xattrs -C "$DIST" -czf - . | "${SSH[@]}" "set -e; d=/srv/ghostqueue/releases/$REL; mkdir -p \$d; tar -xzf - -C \$d; chmod -R u=rwX,go=rX \$d"
prev=$("${SSH[@]}" 'basename "$(readlink /srv/ghostqueue/current 2>/dev/null)" 2>/dev/null || true')
switch "$REL"

echo "== verify https://$HOST"
# Use public DNS, so a stale local resolver cache cannot fail (or fake) the check.
ip=$(dig +short "$HOST" @1.1.1.1 | tail -n1)
get() { curl -fsS --max-time 15 ${ip:+--resolve "$HOST:443:$ip"} "https://$HOST$1"; }
ok=1
page=$(get /) || ok=0
grep -q '<title>Ghost Queue' <<<"$page" || ok=0
bundle=$(grep -o 'assets/index-[^"]*\.js' <<<"$page" | head -1)
[ -n "$bundle" ] && get "/$bundle" >/dev/null || ok=0
get /board.html | grep -q 'crowd screen' || ok=0
if [ "$ok" = 0 ]; then
  echo "verification failed"
  if [ -n "$prev" ]; then switch "$prev"; echo "rolled back to $prev"; fi
  exit 1
fi
echo "== live: https://$HOST ($REL)"
