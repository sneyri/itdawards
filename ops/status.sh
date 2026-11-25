#!/bin/bash
set -uo pipefail
systemctl --no-pager --full status itd-awards itd-awards-bot postgresql@18-main nginx itd-awards-backup.timer
df -h /
pg_lsclusters
curl --fail --silent --show-error -o /dev/null -w 'HTTPS /: %{http_code}\n' https://itdawards.space/
find /var/backups/itd-awards -maxdepth 2 -name VERIFIED -printf '%h\n' | sort
