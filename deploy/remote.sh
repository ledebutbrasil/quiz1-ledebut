#!/bin/sh
set -eu
umask 077
work=$(mktemp -d)
cleanup() { rm -f "$work/key" "$work/known_hosts"; rmdir "$work"; }
trap cleanup EXIT
printf '%s\n' "$QUIZ_DEPLOY_KEY" > "$work/key"
printf '%s\n' "$QUIZ_KNOWN_HOSTS" > "$work/known_hosts"
exec_remote() {
    ssh -T -i "$work/key" -o BatchMode=yes -o IdentitiesOnly=yes \
        -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$work/known_hosts" \
        -o ConnectTimeout=15 -o ServerAliveInterval=15 \
        "quiz-deploy@$QUIZ_HOST" "$@"
}
exec_remote "$@"
