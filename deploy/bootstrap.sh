#!/bin/sh
# Run once as the VPS administrator. Arguments are two public SSH key files.
set -eu
base=/srv/quiz-ledebut
tools=/usr/local/libexec/quiz-ledebut
user=quiz-deploy
image=nginx:alpine@sha256:54f2a904c251d5a34adf545a72d32515a15e08418dae0266e23be2e18c66fefa

[ "$#" -eq 2 ]
ssh-keygen -l -f "$1" >/dev/null
ssh-keygen -l -f "$2" >/dev/null
if ! id "$user" >/dev/null 2>&1; then
    useradd --system --create-home --home-dir /var/lib/quiz-deploy --shell /bin/sh "$user"
fi
[ "$(getent passwd "$user" | cut -d: -f6)" = /var/lib/quiz-deploy ]
install -d -m 0755 "$tools"
install -m 0644 release.py host.py nginx.conf "$tools/"
install -d -m 0755 -o "$user" -g "$user" "$base" "$base/staging" "$base/production" \
    "$base/staging/releases" "$base/production/releases"
install -d -m 0755 -o "$user" -g "$user" /opt/apps/quiz-ledebut/_releases
install -d -m 0755 -o root -g root /var/lib/quiz-deploy
chown root:root /var/lib/quiz-deploy
install -d -m 0755 -o root -g root /var/lib/quiz-deploy/.ssh
authorized=$(mktemp /var/lib/quiz-deploy/.ssh/keys.XXXXXX)
trap 'rm -f "$authorized"' EXIT
printf 'restrict,command="/usr/bin/python3 %s/host.py stage" %s\n' "$tools" "$(cat "$1")" > "$authorized"
printf 'restrict,command="/usr/bin/python3 %s/host.py production" %s\n' "$tools" "$(cat "$2")" >> "$authorized"
chmod 0644 "$authorized"
mv -f "$authorized" /var/lib/quiz-deploy/.ssh/authorized_keys

if ! docker container inspect quiz-ledebut-staging >/dev/null 2>&1; then
    docker run -d --name quiz-ledebut-staging --restart unless-stopped --memory 96m \
        --publish 127.0.0.1:18881:80 \
        --mount type=bind,source="$base/staging",target=/srv/quiz,readonly \
        --mount type=bind,source="$tools/nginx.conf",target=/etc/nginx/conf.d/default.conf,readonly \
        "$image"
fi
