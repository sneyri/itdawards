#!/bin/bash
# Restore rehearsal only. Never connects to or overwrites the production cluster.
set -Eeuo pipefail
umask 077
export PATH=/usr/lib/postgresql/18/bin:/usr/sbin:/usr/bin:/sbin:/bin
[[ $# == 1 && $EUID == 0 ]] || { echo 'Usage (root): restore.sh BACKUP_DIRECTORY' >&2; exit 2; }
backup=$(realpath -e -- "$1")
(cd "$backup"; sha256sum -c SHA256SUMS)
work=$(mktemp -d /var/tmp/itd-restore-XXXXXXXX)
chmod 700 "$work"
chown postgres:postgres "$work"
cleanup() {
  runuser -u postgres -- pg_ctl -D "$work/pg" -m immediate -w stop >/dev/null 2>&1 || true
  # Unique mktemp directory, never a caller-supplied target.
  [[ $work == /var/tmp/itd-restore-* ]] && rm -rf -- "$work"
}
trap cleanup EXIT
runuser -u postgres -- initdb -D "$work/pg" --auth-local=trust --auth-host=reject >/dev/null
runuser -u postgres -- pg_ctl -D "$work/pg" -l "$work/postgres.log" -o "-c listen_addresses='' -c unix_socket_directories='$work' -p 55439" -w start >/dev/null
runuser -u postgres -- createdb -h "$work" -p 55439 restore_test
cat "$backup/database.dump" | runuser -u postgres -- pg_restore -h "$work" -p 55439 -d restore_test --no-owner --no-privileges --exit-on-error
runuser -u postgres -- psql -h "$work" -p 55439 -d restore_test -v ON_ERROR_STOP=1 -c 'SELECT count(*) AS votes FROM votes; SELECT count(*) AS users FROM users; SELECT count(*) AS jury_votes FROM jury_votes;'
mkdir "$work/files"
tar -xzf "$backup/files.tar.gz" -C "$work/files"
test -s "$work/files/opt/itd-awards/.env"
test -d "$work/files/var/lib/itd-awards-media"
echo 'Isolated database and file restore passed'
