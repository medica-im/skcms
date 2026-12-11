#!/usr/bin/env bash
#
# Waits until every service of a compose stack runs healthy, or runs with no
# health check, and gives up after a timeout.
#
# Usage: wait-stack-healthy.sh
#   COMPOSE              the compose command, scoped to the stack to ask about
#                        (test-all passes its own: the dev file, run from the
#                        backend directory)
#   STACK_WAIT_TIMEOUT   seconds to wait (default 300)
#   STACK_POLL_INTERVAL  seconds between two looks (default 5)
#
# Exits 0 once healthy. Exits 1 on timeout, naming on stderr each service still
# not healthy and its state.
#
# `compose up --wait` alone is not enough: it gives up the moment it sees a
# container already marked unhealthy. Recreating celery's broker (redis,
# rabbitmq) marks celery unhealthy, and docker keeps the mark until its next
# ping passes, which it does once the worker has reconnected.
set -uo pipefail

COMPOSE="${COMPOSE:?COMPOSE is the compose command to ask}"
timeout="${STACK_WAIT_TIMEOUT:-300}"
interval="${STACK_POLL_INTERVAL:-5}"

# One line per service not running healthy: "<service> (<why>)".
not_healthy() {
    local services
    # shellcheck disable=SC2086
    services="$($COMPOSE config --services 2>/dev/null)"
    if [[ -z "$services" ]]; then
        echo "stack (no service)"
        return
    fi
    # shellcheck disable=SC2086
    $COMPOSE ps -a --format json 2>/dev/null | jq -rs --arg services "$services" '
        (map({key: .Service, value: .}) | from_entries) as $by
        | $services | split("\n")[] | select(. != "")
        | . as $s | $by[$s] as $c
        | if $c == null then "\($s) (missing)"
          elif $c.State != "running" then "\($s) (\($c.State))"
          elif (($c.Health // "") | IN("healthy", "")) then empty
          else "\($s) (\($c.Health))" end'
}

start=$SECONDS
while :; do
    pending="$(not_healthy)"
    [[ -z "$pending" ]] && exit 0
    elapsed=$((SECONDS - start))
    if (( elapsed >= timeout )); then
        echo "not healthy after ${elapsed}s: ${pending//$'\n'/, }" >&2
        exit 1
    fi
    echo "waiting on: ${pending//$'\n'/, } (${elapsed}s)"
    sleep "$interval"
done
