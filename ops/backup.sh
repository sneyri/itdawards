#!/bin/bash
set -Eeuo pipefail
umask 077
export PATH=/usr/lib/postgresql/18/bin:/usr/sbin:/usr/bin:/sbin:/bin
exec 9>/run/lock/itd-backup.lock
flock -n 9 || { echo 'Backup already running' >&2; exit 1; }
root=/var/backups/itd-awards
install -d -m 700 "$root"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
work=$(mktemp -d "$root/.partial-$stamp-XXXXXX")
trap 'echo "Incomplete backup retained: $work" >&2' ERR
runuser -u postgres -- pg_dump -p 5433 -Fc itd_awards >"$work/database.dump"
runuser -u postgres -- pg_dumpall -p 5433 --globals-only >"$work/globals.sql"
# Dump first: media files created after its snapshot are harmless extra files.
# Concurrent deletion of media must be prohibited during backup.
tar -czf "$work/files.tar.gz" -C / opt/itd-awards opt/itd-node opt/itd-certbot var/lib/itd-awards-media etc/nginx etc/systemd/system etc/cron.d etc/postgresql etc/letsencrypt usr/local/bin usr/local/sbin/itd-awards
pg_restore -l "$work/database.dump" >"$work/database.list"
tar -tzf "$work/files.tar.gz" >/dev/null
(cd "$work"; sha256sum database.dump globals.sql files.tar.gz database.list >SHA256SUMS; sha256sum -c SHA256SUMS)
/usr/local/sbin/itd-awards/restore.sh "$work"
touch "$work/VERIFIED"
mv -- "$work" "$root/$stamp"
trap - ERR
# Only complete, restore-verified backups made by this script are rotated.
mapfile -t copies < <(find "$root" -mindepth 2 -maxdepth 2 -name VERIFIED -printf '%h\n' | grep -E '/[0-9]{8}T[0-9]{6}Z$' | sort -r)
for ((i=7; i<${#copies[@]}; i++)); do
  [[ ${copies[i]} == "$root/"* ]] || exit 1
  rm -rf -- "${copies[i]}"
done
echo "Verified backup: $root/$stamp"
