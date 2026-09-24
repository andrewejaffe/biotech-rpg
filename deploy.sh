#!/usr/bin/env bash
# Deploys the latest main on the production server, and rolls back if the new version does not come up healthy.
#
#   cd /home/ec2-user/apps/biotech-rpg && ./deploy.sh
#
# Steps: pull, install requirements into the app's venv, build and validate the content, check the app imports,
# restart the service, then check /healthz and the home page. If any step fails, the previous commit is restored
# and the service restarted on it, so a bad deploy leaves the old version running instead of a 502.
# Settings can be overridden: SERVICE=biotech-rpg PORT=8000 ./deploy.sh
set -Eeuo pipefail   # -E: failures inside functions also trigger the rollback trap

SERVICE="${SERVICE:-biotech-rpg}"
PORT="${PORT:-8000}"

# `git pull` below can update this very file, and bash reads scripts while running them, so run from a copy.
if [ -z "${DEPLOY_FROM_COPY:-}" ]; then
  APP_DIR="$(cd "$(dirname "$0")" && pwd)"
  copy="$(mktemp)"
  cp "$0" "$copy"
  DEPLOY_FROM_COPY=1 APP_DIR="$APP_DIR" exec bash "$copy" "$@"
fi
trap 'rm -f "$0"' EXIT
cd "$APP_DIR"
PY=venv/bin/python

log() { printf '\n==> %s\n' "$*"; }

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "The working tree has local changes; commit or discard them before deploying:" >&2
  git status --short --untracked-files=no >&2
  exit 1
fi

PREV="$(git rev-parse HEAD)"

install_and_check() {
  log "Installing requirements"
  "$PY" -m pip install --quiet --disable-pip-version-check -r requirements.txt
  log "Building content"
  "$PY" content_build.py
  log "Checking the app imports"
  "$PY" -c "import app"
}

restart_and_verify() {
  log "Restarting $SERVICE"
  sudo systemctl reset-failed "$SERVICE" 2>/dev/null || true
  sudo systemctl restart "$SERVICE"
  log "Waiting for the app to answer"
  for _ in $(seq 1 20); do
    # Capture the page before searching it: piping into `grep -q` would cut curl off at the first match, which
    # pipefail counts as a failure.
    if curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null 2>&1 &&
       page="$(curl -fsS "http://127.0.0.1:$PORT/" 2>/dev/null)" && [[ "$page" == *gen/content.js* ]]; then
      return 0
    fi
    sleep 1
  done
  return 1
}

rollback() {
  trap - ERR
  set +e
  log "Deploy failed: rolling back to ${PREV:0:7}"
  git reset --hard --quiet "$PREV"
  if install_and_check && restart_and_verify; then
    echo "Rolled back. The site is running ${PREV:0:7}; recent service logs:" >&2
  else
    echo "Rollback did not come up healthy either. Service logs:" >&2
  fi
  sudo journalctl -u "$SERVICE" -n 30 --no-pager >&2 || true
  exit 1
}

log "Pulling latest main"
git pull --ff-only
NEW="$(git rev-parse HEAD)"
if [ "$NEW" = "$PREV" ]; then
  echo "Already up to date at ${NEW:0:7}; redeploying it anyway."
fi

trap rollback ERR
install_and_check
restart_and_verify || false
trap - ERR

log "Deployed ${NEW:0:7}: $(git log -1 --format=%s)"
