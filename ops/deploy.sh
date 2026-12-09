#!/bin/bash
# Activation requires explicit, separately approved downtime.
set -Eeuo pipefail
umask 077
export PATH=/opt/itd-node/bin:/usr/sbin:/usr/bin:/sbin:/bin
[[ $# == 1 || ( $# == 3 && $1 == --activate && $3 == --approved-outage ) ]] || { echo 'Usage: deploy.sh GIT_COMMIT | deploy.sh --activate RELEASE_DIR --approved-outage' >&2; exit 2; }
exec 9>/var/lock/itd-deploy.lock
flock -n 9 || exit 1
repo=/opt/itd-awards
if [[ $1 == --activate ]]; then
  target=$(realpath -e -- "$2")
  [[ $target == /opt/itd-awards-releases/* && -f $target/COMMIT && -d $target/client/dist && -f $target/chat/dist/index.html && -x $target/bot/.venv/bin/python ]] || exit 1
  [[ -z $(git -C "$repo" status --porcelain) ]] || { echo 'Live changes; aborting' >&2; exit 1; }
  # A schema change requires a separately planned migration and rollback.
  diff -qr "$repo/server/database" "$target/server/database" >/dev/null || { echo 'Database code differs; manual migration review required' >&2; exit 1; }
  /usr/local/sbin/itd-awards/backup.sh
  for file in .env server/.env bot/.env; do
    if [[ -f $repo/$file ]]; then cp -p -- "$repo/$file" "$target/$file"; fi
  done
  chown -R itd-awards:itd-awards "$target"
  old=/opt/itd-awards-releases/rollback-$(date -u +%Y%m%dT%H%M%SZ)
  phase=0
  rollback() {
    result=$?
    trap - ERR
    systemctl stop itd-awards-bot itd-awards || true
    if [[ $phase == 2 ]]; then mv -- "$repo" "$target"; fi
    if [[ $phase -ge 1 ]]; then mv -- "$old" "$repo"; fi
    systemctl start itd-awards itd-awards-bot || true
    echo 'Activation failed; previous files restored. Database was not changed.' >&2
    exit "$result"
  }
  trap rollback ERR
  systemctl stop itd-awards-bot itd-awards
  mv -- "$repo" "$old"; phase=1
  mv -- "$target" "$repo"; phase=2
  systemctl start itd-awards itd-awards-bot
  healthy=0
  for ((i=0; i<15; i++)); do
    if systemctl is-active --quiet itd-awards itd-awards-bot && curl -fsS -o /dev/null https://itdawards.space/; then healthy=1; break; fi
    sleep 2
  done
  [[ $healthy == 1 ]]
  trap - ERR
  echo "Activated. Previous checkout preserved: $old"
  exit 0
fi
commit=$(git -C "$repo" rev-parse --verify "$1^{commit}")
[[ -z $(git -C "$repo" status --porcelain) ]] || { echo 'Live checkout has changes; aborting' >&2; exit 1; }
target=/opt/itd-awards-releases/$(date -u +%Y%m%dT%H%M%SZ)-${commit:0:12}
install -d -m 750 /opt/itd-awards-releases
git clone --no-hardlinks "$repo" "$target"
git -C "$target" checkout --detach "$commit"
git -C "$target" remote set-url origin "$(git -C "$repo" remote get-url origin)"
npm ci --prefix "$target/server" --omit=dev
npm ci --prefix "$target/client"
npm run build --prefix "$target/client"
(cd "$target/chat" && npm ci && npm run build)
[[ -f "$target/chat/dist/index.html" ]] || { echo 'Chat build is missing dist/index.html' >&2; exit 1; }
node --check "$target/server/server.js"
python3 -m venv "$target/bot/.venv"
"$target/bot/.venv/bin/pip" install -r "$target/bot/requirements.txt"
printf '%s\n' "$commit" >"$target/COMMIT"
echo "Prepared: $target"
echo "After downtime approval: deploy.sh --activate $target --approved-outage"
