#!/usr/bin/env bash
#
# Run every test suite (frontend + backend) on a development machine.
#
# All paths, hosts and container names come from variables below, each
# overridable from the environment or a .env.test-all file, so moving the repo
# or switching laptop only means changing those values — not this script.
#
# Usage:
#   ./scripts/test-all.sh                 # everything
#   ./scripts/test-all.sh unit bdd        # only the named suites
#   ./scripts/test-all.sh --list          # show suites
#   SKIP_BACKEND=1 ./scripts/test-all.sh  # skip the slow backend suite
#
set -uo pipefail

# --- Configuration -----------------------------------------------------------
# Frontend repo root: derived from this script's own location, so it follows the
# repo wherever it lives.
FRONTEND_DIR="${FRONTEND_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"

# Optional machine-local overrides (git-ignored).
#
# `set -a` around the source so a plain `NAME=value` line is EXPORTED, not just
# set as a shell variable. Most settings here are read by this script itself, so
# either works for them -- but the ones a child process reads (PLAYWRIGHT_WORKERS
# is the one that bites) are invisible without it, and the file looks correct
# while doing nothing.
# shellcheck source=/dev/null
if [[ -f "$FRONTEND_DIR/.env.test-all" ]]; then
    set -a
    source "$FRONTEND_DIR/.env.test-all"
    set +a
fi

BACKEND_DIR="${BACKEND_DIR:-$(cd "$FRONTEND_DIR/../backend" 2>/dev/null && pwd || echo "$FRONTEND_DIR/../backend")}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose-development.yml}"
COMPOSE_CMD="${COMPOSE_CMD:-docker compose}"

# The WordPress that owns WP_SITE's root, everything but its /annuaire. That
# site's sitemap merges WordPress's pages, so a stopped WordPress fails its
# spec with a 503 that reads like an app bug.
WP_SITE="${WP_SITE:-unipa.fr}"
WP_DIR="${WP_DIR:-$HOME/git/wp-unipa}"

# Container/service that owns the Python test run and the Django shell.
BACKEND_TEST_SERVICE="${BACKEND_TEST_SERVICE:-fastapi}"
BACKEND_SHELL_SERVICE="${BACKEND_SHELL_SERVICE:-django}"
BACKEND_WORKDIR="${BACKEND_WORKDIR:-/app}"
NEO4J_SERVICE="${NEO4J_SERVICE:-neo4j}"

# Frontend dev servers used by the Playwright/BDD suite: one per worker, each
# serving its own site over https through nginx (scripts/e2e-workers.sh).
#
# Deliberately not a single localhost:3000 server. Auth.js derives the session
# cookie's name *and* its encryption salt from whether the request looks secure,
# and the backend's fastapi_nextauth_jwt derives the same salt independently, so
# a plain-http origin 401s every authenticated scenario. playwright.config.ts
# carries no webServer entry for the same reason — nothing starts these but the
# helper below.
# The TOTAL number of worker sites, split in half by shape: the lower half is
# served at the root, the upper half under a base path (scripts/e2e-workers.sh).
# playwright runs every scenario against both halves as two projects, so the
# per-project parallelism is half this number -- 8 here keeps the 4-wide runs
# the suite was tuned for while adding the second shape.
E2E_WORKERS="${E2E_WORKERS:-8}"
# Stopped after the suite by default: a run depends on nothing a previous run
# or a developer left behind, and leaves nothing behind. A worker kept for
# days is one more thing that can be slow or stale (the 2026-11-03 annuaire
# failures came from a site server reused after 14 hours). E2E_STOP_AFTER=0
# keeps them for the next invocation, whose cold Vite boot per worker is then
# saved.
E2E_STOP_AFTER="${E2E_STOP_AFTER:-1}"
SERVERS_STARTED_BY_RUN=0

# The site dev server the `sites` Playwright project browses.
#
# It looks like pure overhead during a BDD run — a fifth Vite worth ~700MB on
# top of the four the suite starts, contending for the same cores. It is not.
# nginx routes the real dev.<site> hostnames to it, and the `sites` project
# browses those fixed hostnames rather than a per-worker wN origin
# (playwright.config.ts explains why: those specs are about one tenant's pages,
# so they cannot be measured against whichever site a worker happens to serve).
#
# Without it the specs do not skip, they fail: a route whose server is down
# leaves nginx answering 502, and Lyon 3's tests/contact-layout (skvar) fails 11
# times over with "no layout grid — either this site has no contact page of its
# own and is serving the generic fallback", which reads as a broken contact page
# rather than a missing server. Hence ensure_site_server below, which starts it
# when it is absent instead of leaving the run to fail that way.
#
# SITE_CONTEXT names the dev.yml context to serve; its port comes from there
# too. Do NOT reintroduce a hardcoded default port: this file carried
# DEV_SERVER_PORT=3000 long after each site moved to its own port (3010-3019,
# scripts/nginx/dev-site-ports.conf), so every check silently probed a port
# nothing had bound since — the guard above was dead code and the 11 failures it
# describes came back.
SITE_CONTEXT="${SITE_CONTEXT:-lyon3}"

# The layouts the BDD scenarios run in, one pass of the worker sites each
# (scripts/e2e-workers.sh says what a layout is). route and proxied run every
# scenario: a base path is a bug class of its own and only shows under one. home
# runs the scenarios about the directory page only (@directory-page), because
# that page moves between layouts and the rest of the suite does not care.
BDD_LAYOUTS="${BDD_LAYOUTS:-route proxied home}"
E2E_STOP_DEV_SERVER="${E2E_STOP_DEV_SERVER:-0}"
PKG_MANAGER="${PKG_MANAGER:-pnpm}"

# The `sites` specs run on this run's own server for each site, beside any dev
# server the developer has up: same dev.<site> hostname, the dev port + 200.
# Its Playwright and its own checks resolve those names to SITES_VIA, where
# scripts/nginx/dev-site-test.conf answers (install it once, see that file).
# SITES_VIA= (empty) goes back to the dev ports, stopping whatever holds them.
export SITES_VIA="${SITES_VIA-127.0.0.2}"
SITE_TEST_PORT_OFFSET=200

# Neo4j is slow to become healthy; `compose up --wait` alone gives up too early.
NEO4J_HEALTH_TIMEOUT="${NEO4J_HEALTH_TIMEOUT:-180}"
STACK_WAIT_TIMEOUT="${STACK_WAIT_TIMEOUT:-300}"

# Toggles
SKIP_BACKEND="${SKIP_BACKEND:-0}"
SKIP_FRONTEND="${SKIP_FRONTEND:-0}"
SEED_BDD_USERS="${SEED_BDD_USERS:-1}"

# The typecheck suite fails on the svelte-check error count rising above a
# per-site baseline. The numbers, and why there is one per site, are in
# scripts/typecheck-baselines.conf; the pre-push hook reads them the same way.
typecheck_baseline() {
    "$FRONTEND_DIR/scripts/typecheck-baseline-of.sh" "$1"
}

ALL_SUITES=(typecheck unit backend bdd)

# --- One run at a time -------------------------------------------------------
# The suite owns shared, machine-wide state while it runs: the four worker dev
# servers, the site dev server, the skvar checkout and the .env symlink. Two
# runs at once do not merely queue — the second stops servers the first is
# mid-scenario against, and moves the checkout under it, so both fail in ways
# that look like product bugs and neither is reproducible.
#
# Held for the whole run and released when the process exits, however it exits.
# Non-blocking on purpose: waiting would leave somebody staring at a silent
# terminal for seven minutes, so a second run says what is already running and
# stops. TEST_ALL_LOCK=0 opts out for the rare case of deliberately running two
# disjoint suites at once.
LOCK_FILE="${TEST_ALL_LOCK_FILE:-${TMPDIR:-/tmp}/test-all.$(id -u).lock}"

# --help and --list run nothing and touch nothing, so they must never be
# refused: being unable to read the help because a run is in progress — or
# because a lock leaked — leaves you with an error and no way to learn the
# option that clears it.
case " $* " in
    *" -h "*|*" --help "*|*" --list "*) TEST_ALL_LOCK=0 ;;
esac

# The run in the snapshot worktree is this same process, exec'd (see Snapshot
# below): it holds the lock on the descriptor it inherited, and flock on a new
# descriptor would refuse it.
if [[ -n "${TEST_ALL_LOCK_FD:-}" ]]; then
    LOCK_FD="$TEST_ALL_LOCK_FD"
    TEST_ALL_LOCK=0
fi

if [[ "${TEST_ALL_LOCK:-1}" == "1" ]]; then
    # Opened >> rather than >: `>` truncates on open, which happens *before*
    # flock decides who wins — so the losing run would wipe the holder's pid and
    # then read the empty file it had just emptied, and could never name who to
    # wait for.
    exec {LOCK_FD}>>"$LOCK_FILE" || true
    if [[ -n "${LOCK_FD:-}" ]] && ! flock -n "$LOCK_FD"; then
        holder="$(head -1 "$LOCK_FILE" 2>/dev/null)"
        # A pid is only worth printing if it is still there: a stale file from a
        # run killed mid-flight would otherwise send somebody chasing a pid that
        # belongs to something else entirely by now.
        [[ -n "$holder" ]] && ! kill -0 "$holder" 2>/dev/null && holder=""

        echo "error: the test lock is held." >&2
        if [[ -n "$holder" ]]; then
            echo "       A run is in progress (pid $holder):" >&2
            echo "         $(ps -o cmd= -p "$holder" 2>/dev/null | cut -c1-70)" >&2
            echo "       Wait for it, or stop it with:  kill $holder" >&2
        else
            # No live holder, yet the lock is taken: something inherited the file
            # descriptor. Named rather than guessed: this used to say "usually
            # the worker dev servers", and the real holders on 2026-10-02 were
            # the site servers' launching subshells (see drop_lock).
            echo "       No run is active, so a stopped one leaked it. Holding it:" >&2
            local_holders=""
            for fd in /proc/[0-9]*/fd/*; do
                [[ "$(readlink "$fd" 2>/dev/null)" == "$LOCK_FILE" ]] || continue
                pid="${fd#/proc/}"; pid="${pid%%/*}"
                [[ "$pid" == "$$" ]] && continue
                local_holders+="$pid "
                echo "         $pid  $(tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null | cut -c1-100)" >&2
            done
            [[ -z "$local_holders" ]] && echo "         (none found)" >&2
            echo "       Free it by stopping them:" >&2
            echo "         kill ${local_holders:-<pids above>}" >&2
        fi
        echo "       Or bypass the lock entirely:  TEST_ALL_LOCK=0 $0 $*" >&2
        exit 1
    fi
    # Won the lock: replace the file's contents with this run's pid. Truncated
    # here, under the lock, where no other run can be reading it.
    if [[ -n "${LOCK_FD:-}" ]]; then
        : >"$LOCK_FILE"
        printf '%s\n' "$$" >"$LOCK_FILE"
    fi
fi

# --- Output helpers ----------------------------------------------------------
if [[ -t 1 ]]; then
    BOLD=$'\e[1m'; RED=$'\e[31m'; GREEN=$'\e[32m'; YELLOW=$'\e[33m'; DIM=$'\e[2m'; NC=$'\e[0m'
else
    BOLD=''; RED=''; GREEN=''; YELLOW=''; DIM=''; NC=''
fi

# shellcheck source=lib/test-servers.sh
source "$FRONTEND_DIR/scripts/lib/test-servers.sh"
# shellcheck source=lib/unit-runner.sh
source "$FRONTEND_DIR/scripts/lib/unit-runner.sh"

# Runs a command with the lock file descriptor closed.
#
# Anything started here that outlives the run — the worker dev servers most of
# all, which are deliberately left up so the next run reuses them — would
# otherwise inherit the descriptor and hold the lock after this process exits.
# The lock then belongs to a pid that is long gone, and every later invocation
# is refused by a run that is not happening.
without_lock() {
    if [[ -n "${LOCK_FD:-}" ]]; then
        eval "\"\$@\" ${LOCK_FD}>&-"
    else
        "$@"
    fi
}

# Closes the lock in the current shell, for the subshells that start a server
# and outlive the run. without_lock is not enough there: a function sent to
# the background (`without_lock nohup vite &`) runs in a forked bash, which
# inherits the descriptor and waits on its child — so every site server kept a
# copy of test-all.sh holding the lock for as long as it was up, and the next
# run refused to start.
drop_lock() {
    [[ -n "${LOCK_FD:-}" ]] && eval "exec ${LOCK_FD}>&-"
    return 0
}

step() { printf '\n%s==> %s%s\n' "$BOLD" "$1" "$NC"; }
info() { printf '%s    %s%s\n' "$DIM" "$1" "$NC"; }
ok()   { printf '%s    ok: %s%s\n' "$GREEN" "$1" "$NC"; }
warn() { printf '%s    warning: %s%s\n' "$YELLOW" "$1" "$NC"; }
fail() { printf '%s    failed: %s%s\n' "$RED" "$1" "$NC"; }

declare -a RESULT_NAMES=() RESULT_STATES=() RESULT_TIMES=()

record() { RESULT_NAMES+=("$1"); RESULT_STATES+=("$2"); RESULT_TIMES+=("$3"); }

# Runs a suite, timing it and recording pass/fail without aborting the run.
run_suite() {
    local name="$1"; shift
    step "$name"
    local start=$SECONDS
    if "$@"; then
        local d=$((SECONDS - start)); ok "$name (${d}s)"; record "$name" pass "$d"
    else
        local d=$((SECONDS - start)); fail "$name (${d}s)"; record "$name" fail "$d"
    fi
}

usage() {
    cat <<EOF
Usage: $(basename "$0") [suite ...] [site ...]

Suites: ${ALL_SUITES[*]}
  typecheck  svelte-check on the frontend
  unit       vitest unit tests (src/)
  backend    pytest inside the $BACKEND_TEST_SERVICE container
  bdd        Playwright + Gherkin end-to-end tests

Sites: $(all_contexts | tr '\n' ' ')
  Named by their dev.yml name (lyon3) or the host they serve
  (dev.santelyon3.fr). With none named, the stages that depend on which
  tenant is checked out — typecheck, unit and bdd — run once per site:
  a page or a spec belonging to one tenant is skipped on the others, and
  each site's svelte-check count is judged against its own baseline
  (scripts/typecheck-baselines.conf). unit runs in full on the first site
  and, on the others, only the tests their skvar branch carries.
  backend runs once: it has no tenant.

  Each site is switched to with dev.sh, which moves the skvar branch and the
  .env symlink together, so the checkout is left on whichever site ran last.

Options:
  --list     list suites and sites, and exit
  -h|--help  this help

Key variables (override via env or $FRONTEND_DIR/.env.test-all):
  FRONTEND_DIR=$FRONTEND_DIR
  BACKEND_DIR=$BACKEND_DIR
  COMPOSE_FILE=$COMPOSE_FILE
  BACKEND_TEST_SERVICE=$BACKEND_TEST_SERVICE
  E2E_WORKERS=$E2E_WORKERS  E2E_STOP_AFTER=$E2E_STOP_AFTER
  PLAYWRIGHT_WORKERS=${PLAYWRIGHT_WORKERS:-<half the cores>}  (scenarios run at once; the limit is RAM)
  BDD_PROJECT=${BDD_PROJECT:-<all>}  (one playwright project: chromium, chromium-serial, sites-<tenant>...)
  BDD_LAYOUTS=$BDD_LAYOUTS  (the layouts of the worker sites the scenarios run in: route proxied home;
             see scripts/e2e-workers.sh. @directory-page scenarios run on all three,
             @welcome-page ones on route only, the rest on route and proxied)
  BDD_GREP=${BDD_GREP:-<all>}  (only the scenarios whose title matches; the run counts as partial)
  TEE_LOG=${TEE_LOG-<logs/test-all-DATE.log>}  (the run is also written here; follow it with
             tail -f logs/test-all-latest.log. TEE_LOG= turns it off)
  SITE_CONTEXT=$SITE_CONTEXT  (dev.yml context serving dev.<site> for the sites project; started if absent)
  E2E_STOP_DEV_SERVER=$E2E_STOP_DEV_SERVER  (0 keep the site server up; 1 stop it for the run; STOP leave it stopped)
  SKIP_BACKEND=$SKIP_BACKEND  SKIP_FRONTEND=$SKIP_FRONTEND  SEED_BDD_USERS=$SEED_BDD_USERS
EOF
}

# --- Backend stack -----------------------------------------------------------
compose() { (cd "$BACKEND_DIR" && $COMPOSE_CMD -f "$COMPOSE_FILE" "$@"); }
# A helper script that asks about the stack, given the same compose command as
# compose(): scoped to the dev stack's project, never to a container by name.
compose_scoped() {
    local helper="$1"; shift
    (cd "$BACKEND_DIR" && COMPOSE="$COMPOSE_CMD -f $COMPOSE_FILE" "$FRONTEND_DIR/scripts/$helper" "$@")
}

stack_healthy() {
    local total up
    total=$(compose config --services 2>/dev/null | wc -l)
    up=$(compose ps --format json 2>/dev/null \
        | jq -s '[.[] | select(.State == "running" and (.Health == "healthy" or .Health == ""))] | length' 2>/dev/null)
    [[ -n "$total" && "$total" -gt 0 && "${up:-0}" -eq "$total" ]]
}

wait_for_neo4j() {
    local waited=0
    while (( waited < NEO4J_HEALTH_TIMEOUT )); do
        local s
        s=$(compose_scoped neo4j-health.sh "$NEO4J_SERVICE")
        [[ "$s" == "healthy" ]] && return 0
        info "neo4j: $s (${waited}s)"
        sleep 10; waited=$((waited + 10))
    done
    return 1
}

ensure_stack() {
    local missing=()
    for tool in docker jq curl; do
        command -v "$tool" >/dev/null 2>&1 || missing+=("$tool")
    done
    if (( ${#missing[@]} )); then
        fail "missing required tool(s): ${missing[*]}"; return 1
    fi
    if ! docker info >/dev/null 2>&1; then
        fail "the docker daemon is not reachable"; return 1
    fi
    if [[ ! -f "$BACKEND_DIR/$COMPOSE_FILE" ]]; then
        fail "compose file not found: $BACKEND_DIR/$COMPOSE_FILE (set BACKEND_DIR/COMPOSE_FILE)"
        return 1
    fi
    if stack_healthy; then
        info "backend stack already healthy"; return 0
    fi
    info "starting backend services (neo4j takes ~40s to become healthy)..."
    # Start neo4j on its own first: it is slow, and `up --wait` would otherwise
    # abort its dependents with "dependency failed to start".
    compose up -d "$NEO4J_SERVICE" || true
    wait_for_neo4j || { fail "neo4j did not become healthy in ${NEO4J_HEALTH_TIMEOUT}s"; return 1; }
    # Now the rest, which depend on a healthy neo4j.
    compose up -d --wait --wait-timeout "$STACK_WAIT_TIMEOUT" || true
    STACK_WAIT_TIMEOUT="$STACK_WAIT_TIMEOUT" compose_scoped wait-stack-healthy.sh \
        || { fail "backend stack is not fully healthy"; compose ps; return 1; }
    ok "backend stack healthy"
}

# Started, not only checked, like the backend stack: a run left alone should
# not fail on a container someone stopped. --no-recreate leaves a running
# WordPress exactly as it is. Asked through nginx at the site's origin, which
# is where the sitemap reads it: a running php-fpm can still sit behind a 502.
ensure_wordpress() {
    local origin status
    origin="$(site_origin "dev.$WP_SITE")"
    if [[ ! -f "$WP_DIR/docker-compose.yml" ]]; then
        fail "WordPress compose file not found: $WP_DIR/docker-compose.yml (set WP_DIR)"
        return 1
    fi
    (cd "$WP_DIR" && $COMPOSE_CMD up -d --no-recreate --wait --wait-timeout "$STACK_WAIT_TIMEOUT" >/dev/null 2>&1) || true
    status="$(curl -sk -o /dev/null -w '%{http_code}' --max-time 20 "$origin/wp-json/")"
    if [[ "$status" != "200" ]]; then
        fail "WordPress at $origin answers ${status:-nothing} on /wp-json/"
        (cd "$WP_DIR" && $COMPOSE_CMD ps -a)
        return 1
    fi
    ok "WordPress at $origin answering"
}

# --- Frontend dev servers for the BDD suite ----------------------------------
# The hostname each worker is browsed at, mirroring worker_domain() in
# e2e-workers.sh. Overridable together with E2E_WORKER_DOMAIN, which that script
# already honours.
#
# The default is assigned separately rather than inline as
# ${E2E_WORKER_DOMAIN:-w{i}.dev.medica.im}: bash reads the '}' of '{i}' as the
# end of the parameter expansion, so that form yields "w{i.dev.medica.im}" and
# every worker is probed at a hostname that does not resolve. The same trap is
# documented in e2e-workers.sh, which solves it the same way.
E2E_WORKER_DOMAIN_TEMPLATE="w{i}.dev.medica.im"
[[ -n "${E2E_WORKER_DOMAIN:-}" ]] && E2E_WORKER_DOMAIN_TEMPLATE="$E2E_WORKER_DOMAIN"

e2e_worker_origin() {
    printf 'https://%s' "$(printf '%s' "$E2E_WORKER_DOMAIN_TEMPLATE" | sed "s/{i}/$1/")"
}

# Checked through nginx rather than on 127.0.0.1:<port>: a Vite process can be
# up and bound while nginx still answers 502, and that combination is what makes
# every scenario fail on a page the app never rendered. The suite browses these
# origins, so these are what must answer.
e2e_workers_ready() {
    local i origin
    for ((i = 0; i < E2E_WORKERS; i++)); do
        origin="$(e2e_worker_origin "$i")"
        curl -skf -o /dev/null --max-time 10 "$origin/" || return 1
    done
}

# The port and hostname SITE_CONTEXT is served on, read from dev.yml so this
# script cannot drift from the map dev.sh and nginx already agree on.
site_field() {
    "${YQ:-yq}" -r ".contexts[] | select(.name == \"$SITE_CONTEXT\") | $1" \
        "$FRONTEND_DIR/dev.yml" 2>/dev/null | head -1
}

site_port() { site_field '.port'; }

# The hostname is the env_file's suffix — .env.dev.santelyon3.fr serves
# dev.santelyon3.fr — which is also how dev.sh derives it.
site_host() { site_field '.env_file' | sed 's/^\.env\.//'; }

site_server_pid() {
    local port="$1"
    # Matched on the vite.js child rather than the npx wrapper that may have
    # spawned it: killing the wrapper orphans the child, which keeps the port
    # bound (the same trap e2e-workers.sh documents in stop()).
    pgrep -f "vite\.js .*--port $port( |$)" 2>/dev/null | head -1
}

# Set when this script stopped the site server, so only a server we paused is
# ever restarted — never one the user started after we looked.
DEV_SERVER_WAS_RUNNING=0

stop_dev_server() {
    [[ "$E2E_STOP_DEV_SERVER" == "0" ]] && return 0
    local port; port="$(site_port)"
    [[ -z "$port" ]] && return 0
    local pid; pid="$(site_server_pid "$port")"
    [[ -z "$pid" ]] && return 0

    # A worker must never be the thing we stop. They are :3300+ and the sites
    # are :3010-3019, but both are overridable and a mistake here would take
    # down the suite it is meant to help.
    local i
    for ((i = 0; i < E2E_WORKERS; i++)); do
        if [[ "$port" == "$((${E2E_BASE_PORT:-3300} + i))" ]]; then
            warn "$SITE_CONTEXT is on worker w$i's port ($port); not touching it"
            return 0
        fi
    done

    info "stopping the $SITE_CONTEXT dev server on :$port (pid $pid) to free memory for the browsers"
    kill "$pid" 2>/dev/null || return 0
    DEV_SERVER_WAS_RUNNING=1
    local waited=0
    while (( waited < 10 )) && kill -0 "$pid" 2>/dev/null; do
        sleep 1; waited=$((waited + 1))
    done
    kill -0 "$pid" 2>/dev/null && kill -9 "$pid" 2>/dev/null
    return 0
}

start_dev_server() {
    (( DEV_SERVER_WAS_RUNNING )) || return 0
    DEV_SERVER_WAS_RUNNING=0
    [[ "$E2E_STOP_DEV_SERVER" == "STOP" ]] && { info "leaving the dev server stopped"; return 0; }
    ensure_site_server
}

# Bring up the site server the `sites` project needs, if it is not already
# answering through nginx.
#
# Checked through nginx rather than on 127.0.0.1:<port>, for the same reason as
# the workers: Vite can be bound while nginx still answers 502, and that pairing
# is exactly what makes the specs fail on a page the app never rendered.
ensure_site_server() {
    local port host origin
    port="$(site_port)"; host="$(site_host)"
    if [[ -z "$port" || -z "$host" ]]; then
        warn "no dev.yml entry for SITE_CONTEXT=$SITE_CONTEXT; the sites specs may fail"
        return 0
    fi
    origin="https://$host"

    if curl -skf -o /dev/null --max-time 10 "$origin/"; then
        info "$host is answering (:$port)"
        return 0
    fi

    info "starting the $SITE_CONTEXT dev server for $host (:$port)..."
    mkdir -p "$FRONTEND_DIR/.e2e-workers"
    # Through dev.sh rather than a bare `pnpm dev`: it also points the .env
    # symlink and the skvar submodule at this context, and a server started
    # without those renders a different tenant — which is the failure this is
    # here to prevent, one layer down.
    #
    # The subshell's output is redirected with `exec` BEFORE the call, never on
    # the call: a redirection on a shell function (without_lock) makes bash
    # save the current stdout/stderr on fds 10+ for the call's duration, and
    # this subshell lives as long as the server. Those saved copies were the
    # run log's pipe, so tee never saw EOF and the run hung after its summary.
    (exec > "$FRONTEND_DIR/.e2e-workers/site-$SITE_CONTEXT.log" 2>&1
     drop_lock
     cd "$FRONTEND_DIR" && nohup ./scripts/dev.sh --restart "$SITE_CONTEXT" &)

    local waited=0
    while (( waited < 90 )); do
        sleep 5; waited=$((waited + 5))
        curl -skf -o /dev/null --max-time 10 "$origin/" && {
            ok "$host answering through nginx (${waited}s)"; return 0
        }
    done
    warn "$host did not answer in ${waited}s; the sites specs will fail"
    return 0
}

# Every tenant the `sites` project browses, from the specs themselves.
#
# Read rather than listed, so a spec added for a new site is served without
# anyone remembering to update this script — the alternative is a spec that
# skips silently, which is a test that did not run wearing the colour of one
# that passed.
sites_project_hosts() {
    local names
    names="$(grep -rhoE "originFor\('[^']+'\)" "$FRONTEND_DIR/tests/sites" 2>/dev/null |
        sed -E "s/originFor\('([^']+)'\)/\1/" | sort -u)"
    # Most specs name their site through a SITE constant.
    names+=$'\n'"$(grep -rhoE "^const SITE = '[^']+'" "$FRONTEND_DIR/tests/sites" 2>/dev/null |
        sed -E "s/^const SITE = '([^']+)'/\1/")"
    # And a site's own specs, in its skvar branch under tests/: read from each
    # context's branch, since its worktree may not be built yet, and from the
    # submodule's working tree for specs not committed yet.
    local skvar="$FRONTEND_DIR/src/routes/(skvar)" branch
    while read -r branch; do
        names+=$'\n'"$(git -C "$skvar" grep -hoE "^const SITE = '[^']+'" "$branch" -- tests 2>/dev/null |
            sed -E "s/^const SITE = '([^']+)'/\1/")"
    done < <("${YQ:-yq}" -r '.contexts[].development_skvar_branch' "$FRONTEND_DIR/dev.yml" 2>/dev/null)
    names+=$'\n'"$(grep -rhoE "^const SITE = '[^']+'" "$skvar/tests" 2>/dev/null |
        sed -E "s/^const SITE = '([^']+)'/\1/")"
    printf '%s\n' "$names" | grep -v '^$' | sort -u
}

# Map a site name as the specs write it (santelyon3.fr) to its dev.yml context.
context_for_site() {
    "${YQ:-yq}" -r \
        ".contexts[] | select(.env_file == \".env.dev.$1\") | .name" \
        "$FRONTEND_DIR/dev.yml" 2>/dev/null | head -1
}

# Bring up *every* site the sites project needs, not only SITE_CONTEXT.
#
# Two specs currently name two different tenants, and only one of them was ever
# served — so the other skipped, every run, and its coverage silently did not
# exist. They can coexist: each context has its own port and its own hostname
# (dev.yml, scripts/nginx/dev-site-ports.conf), and Vite is pointed at the right
# tenant per server with --mode, exactly as the e2e workers already do for four
# servers at once.
ensure_all_site_servers() {
    local site ctx started=()
    # Asked, not looked up: the vhosts' own wildcard :443 answers on SITES_VIA
    # too, so a listening socket proves nothing. Only dev-site-test.conf marks
    # its responses — whatever the status, a 502 from a server not yet started
    # included.
    if [[ -n "$SITES_VIA" ]]; then
        local probe=0
        "$FRONTEND_DIR/scripts/site-test-route.sh" "$(site_host)" "$SITES_VIA" || probe=$?
        if (( probe == 1 )); then
            fail "the route to this run's site servers is not installed on $SITES_VIA"
            info "install it once:  sudo ln -s ${TEST_ALL_CHECKOUT:-$FRONTEND_DIR}/scripts/nginx/dev-site-test.conf /etc/nginx/sites-enabled/dev-site-test"
            info "                  sudo nginx -t && sudo systemctl reload nginx"
        elif (( probe )); then
            fail "nothing answers on $SITES_VIA for this run's site servers"
        fi
        if (( probe )); then
            info "or run on the dev ports, stopping any dev server there:  SITES_VIA= ${TEST_ALL_CHECKOUT:-$FRONTEND_DIR}/scripts/test-all.sh"
            return 1
        fi
    fi
    while read -r site; do
        [[ -z "$site" ]] && continue
        ctx="$(context_for_site "$site")"
        if [[ -z "$ctx" ]]; then
            warn "no dev.yml context serves '$site'; its specs will fail"
            continue
        fi
        SITE_CONTEXT="$ctx" ensure_site_server_for "$ctx" && started+=("$ctx")
    done < <(sites_project_hosts)
    (( ${#started[@]} )) || { warn "no site servers started; the sites specs will fail"; return 0; }
    warm_site_servers "${started[@]}"
}

# Each site server's app root once more, after the last one has started.
#
# A server's first page compiles its whole SSR module graph, and under the
# eight BDD workers that took more than requireSite's 15s: on 2026-10-02 three
# annuaire specs failed before testing anything, retry included. That run's
# servers also shared src/paraglide, so each new start made the ones before it
# cold again; they now each have their own (ensure_site_server_for), but the
# first compile still has to happen somewhere, and here, unloaded, it costs a
# few seconds.
#
# The app root, not the origin's: on unipa the origin root is WordPress, and
# warming it would compile nothing.
#
# And the routes the specs go on to visit, one by one: Vite compiles a route on
# its first request and is single-threaded, so a spec's guard on the root waited
# behind another worker's cold /e/<slug> and missed its 15s (three annuaire
# specs on 2026-11-16, with the root warmed). The entry and the facility are the
# first active ones of the same API the reload spec samples.
warm_site_servers() {
    local ctx host origin base path result sample
    for ctx in "$@"; do
        host="$(SITE_CONTEXT="$ctx" site_host)"
        origin="$(site_origin "$host")"
        base="$(site_base_path "$host")"
        sample="$(site_curl -sk --max-time 30 "$origin/api/v2/entries" 2>/dev/null | python3 -c '
import json, sys
try:
    entries = json.load(sys.stdin)
except ValueError:
    entries = []
for e in entries:
    facility = e.get("facility") or {}
    if e.get("active") and e.get("entrySlug") and (facility.get("slug") or facility.get("uid")):
        print("/e/" + e["entrySlug"]); print("/sites/" + (facility.get("slug") or facility["uid"]))
        break
' 2>/dev/null)"
        for path in "" /sites /contact $sample; do
            result="$(site_curl -skL -o /dev/null -w '%{http_code} in %{time_total}s' \
                --max-time 120 "$origin$base${path:-/}" 2>/dev/null)"
            info "warmed $origin$base${path:-/} (${result:-no answer})"
        done
    done
}

# ensure_site_server for a named context, leaving any other site server up.
#
# dev.sh stops any other site server before starting — a server outlives a
# branch switch and would then serve the route manifest of the branch it booted
# with. That is the right rule for a person switching contexts by hand, and the
# wrong one here: these servers are started for the length of a run, against
# tenants whose branches are not being switched under them.
# The pid listening on a TCP port, or empty. Same implementation as dev.sh's;
# duplicated rather than sourced because dev.sh runs `exec vite` at the end and
# sourcing it would take this script with it.
pid_on_port() { ss -ltnpH "sport = :$1" 2>/dev/null | grep -oP 'pid=\K[0-9]+' | head -1 || true; }

# curl a site the way the specs' browser reaches it: through SITES_VIA when
# set (its --host-resolver-rules, in curl's terms), so these checks see this
# run's site servers and not the developer's.
site_curl() {
    if [[ -n "$SITES_VIA" ]]; then curl --connect-to "::$SITES_VIA:" "$@"; else curl "$@"; fi
}

# The port this run's server for a context listens on.
site_server_port() {
    local port; port="$(SITE_CONTEXT="$1" site_port)"
    [[ -z "$port" ]] && return 0
    if [[ -n "$SITES_VIA" ]]; then echo $((port + SITE_TEST_PORT_OFFSET)); else echo "$port"; fi
}

# Where a running site server records what it was started for.
#
# A Vite process cannot be asked which tenant it serves: PUBLIC_ORIGIN is baked
# in at boot and nothing exposes it. So the starter writes it down, and this is
# the only way to tell "the right server" from "a server" without a request.
site_stamp() { printf '%s/.e2e-workers/site-%s.started\n' "$FRONTEND_DIR" "$1"; }

# The env directory a site server reads (ENV_DIR): its own file and nothing
# else. Vite watches .env in its env directory and restarts on every change,
# and the per-tenant stages move the checkout's .env symlink once per site.
site_env_dir() { printf '%s/e2e-sites/%s/env\n' "$FRONTEND_DIR" "$1"; }

# Is the server on this port the one *this context* started, for *this* origin?
#
# The stamp is the fix for the failure that motivated it: a server started at
# one moment, and a .env symlink pointed somewhere else a quarter of an hour
# later, leaves a process whose allowedHosts no longer contains its own
# hostname. It answers 403 to the host nginx forwards and keeps doing so until
# it is restarted — and nothing about the process itself says so.
#
# Stale means: no stamp (started outside this script), a stamp naming a
# different origin, or a stamp whose pid is no longer the one on the port.
site_server_is_ours() {
    local ctx="$1" port="$2" origin="$3" skvar="$4" stamp pid_now stamped_origin stamped_pid
    stamp="$(site_stamp "$ctx")"
    [[ -f "$stamp" ]] || return 1
    # shellcheck source=/dev/null
    stamped_origin="$(sed -n '1p' "$stamp")"
    stamped_pid="$(sed -n '2p' "$stamp")"
    [[ "$stamped_origin" == "$origin" ]] || return 1
    # And on the skvar checkout this run would give it. A tenant whose branch
    # was the submodule's own is served from the submodule; once a later run
    # leaves another branch checked out there, that server renders the wrong
    # tenant again, so it is restarted onto its worktree.
    [[ "$(sed -n '3p' "$stamp")" == "$skvar" ]] || return 1
    [[ "$(sed -n '4p' "$stamp")" == "$(site_env_dir "$ctx")" ]] || return 1
    pid_now="$(pid_on_port "$port")"
    [[ -n "$pid_now" && "$pid_now" == "$stamped_pid" ]]
}

# What the site actually says it is, over the API the app itself uses.
#
# The status code cannot answer this on its own. A 200 only proves *something*
# answered: nginx routes each dev.<site> to a fixed port, so a server on the
# right port serving the wrong tenant passes a status check while every spec
# measured against it is measuring another site. /api/v2/directory names the
# directory, so it distinguishes the two.
#
# Empty when the endpoint cannot be reached or parsed, which the caller treats
# as "cannot confirm" rather than as a mismatch — the endpoint is proxied to the
# backend, so it can be up while the page server is not.
site_reports_slug() {
    local origin="$1"
    site_curl -skfL --max-time 15 "$origin/api/v2/directory" 2>/dev/null |
        "${JQ:-jq}" -r '.slug // empty' 2>/dev/null
}

# The app's base path on a host ("/annuaire" on unipa), or empty.
site_base_path() {
    sed -n 's/^BASE_PATH="\?\([^"]*\)"\?/\1/p' "$FRONTEND_DIR/.env.$1" 2>/dev/null | head -1
}

# Does the server answer both its page and its client modules?
#
# The page alone is not enough. A Vite whose restart was interrupted by another
# one (.env changed twice within seconds, as the per-tenant stages do) is left
# half-closed: SSR still renders, so the page is 200, but every module the
# browser asks for is 504 "Outdated Request" and no page hydrates.
site_server_answers() {
    local host="$1" origin="$2" modules
    site_curl -skfL -o /dev/null --max-time 10 "$origin/" || return 1
    modules="$(site_curl -skL -o /dev/null -w '%{http_code}' --max-time 10 \
        "$origin$(site_base_path "$host")/@vite/client" 2>/dev/null)"
    [[ "$modules" == 200 ]] && return 0
    warn "$host renders its page but not its client modules (@vite/client: HTTP ${modules:-none})"
    warn "  (a Vite left half-closed by overlapping restarts; restarting it)"
    return 1
}

ensure_site_server_for() {
    local ctx="$1" port host origin env_file branch
    port="$(site_server_port "$ctx")"
    host="$(SITE_CONTEXT="$ctx" site_host)"
    [[ -z "$port" || -z "$host" ]] && { warn "no dev.yml entry for $ctx"; return 1; }
    origin="$(site_origin "$host")"

    # The tenant's own skvar, not whichever branch the submodule is on: see
    # scripts/site-routes.sh. Sets ROUTES_DIR and SKVAR_DIR, local to here.
    local ROUTES_DIR SKVAR_DIR routes_env
    routes_env="$("$FRONTEND_DIR/scripts/site-routes.sh" "$ctx")" ||
        { warn "could not prepare $ctx's routes; its specs will fail"; return 1; }
    eval "$routes_env"

    # Answering *and* answering as the right tenant, and started by this script
    # for this origin. Any one of the three alone lets a wrong server through:
    #
    #   * a status check passes for a server on the right port serving another
    #     site, which is what nginx's fixed host->port map makes possible;
    #   * the stamp alone cannot see a server that has since gone wrong;
    #   * the slug alone cannot see a server started before a .env switch, whose
    #     403 the status check catches but whose cause it cannot name.
    if site_server_answers "$host" "$origin"; then
        local serving
        serving="$(site_reports_slug "$origin")"
        if [[ -z "$serving" ]]; then
            # The API is proxied to the backend, so it can be unreachable while
            # the page server is fine. Not enough to condemn a server that is
            # answering, so the status check stands.
            info "$host is answering (:$port; could not confirm which directory)"
            return 0
        fi
        if site_server_is_ours "$ctx" "$port" "$origin" "$SKVAR_DIR"; then
            info "$host is answering (:$port, directory '$serving')"
            return 0
        fi
        # Answering as something, but not a server this run started for this
        # origin. Restarted below rather than trusted: the specs about to run
        # would otherwise measure whichever tenant it happens to serve.
        warn "$host answers on :$port but was not started by this run for $origin"
        warn "  (it reports directory '$serving'; restarting it so the tenant is known)"
    fi

    env_file="$("${YQ:-yq}" -r ".contexts[] | select(.name == \"$ctx\") | .env_file" \
        "$FRONTEND_DIR/dev.yml" 2>/dev/null)"
    branch="$("${YQ:-yq}" -r ".contexts[] | select(.name == \"$ctx\") | .development_skvar_branch" \
        "$FRONTEND_DIR/dev.yml" 2>/dev/null)"
    [[ -z "$env_file" ]] && { warn "no env_file for $ctx"; return 1; }

    # A server already on this port that did not answer the check above is a
    # *foreign* one: same port, different tenant. Vite bakes PUBLIC_ORIGIN in at
    # startup and derives allowedHosts from it, so one started while the .env
    # symlink pointed elsewhere refuses this hostname with 403 and keeps
    # refusing until it is restarted. Starting over it cannot work either —
    # --strictPort makes the new process exit with "Port N is already in use"
    # within a second, after which this function would wait the full 90s for a
    # server that is already dead, then let the specs run against the 403.
    #
    # Named and stopped here rather than reported, because the run cannot
    # proceed without the port and the stale process is by definition not
    # serving anyone correctly.
    local squatter
    squatter="$(pid_on_port "$port" 2>/dev/null)"
    if [[ -n "$squatter" ]]; then
        warn ":$port is held by pid $squatter, which is not this run's $ctx server"
        warn "  (a server started for another tenant refuses this Host with 403)"
        info "stopping it so $ctx can have its own port"
        kill "$squatter" 2>/dev/null
        # Waited on the *port*, not the pid: --strictPort fails if the kernel has
        # not released it yet, which happens a moment after the process is gone.
        # 20s because a Vite mid-boot finishes what it is doing before it exits.
        local freed=0
        for _ in $(seq 200); do
            if ! ss -ltnH "sport = :$port" 2>/dev/null | grep -q .; then freed=1; break; fi
            sleep 0.1
        done
        if (( ! freed )); then
            fail "pid $squatter still holds :$port; stop it and re-run"
            return 1
        fi
    fi

    info "starting the $ctx dev server for $host (:$port)..."
    mkdir -p "$FRONTEND_DIR/.e2e-workers"
    # --mode site.<ctx> with ENV_DIR at a directory holding only .env.site.<ctx>
    # makes this server read its own tenant and nothing else: not the .env
    # symlink, which --mode alone still loads underneath and watches. That is
    # what lets several site servers run at once, and survive the per-tenant
    # stages moving the symlink.
    local env_dir; env_dir="$(site_env_dir "$ctx")"
    mkdir -p "$env_dir" && cp "$FRONTEND_DIR/$env_file" "$env_dir/.env.site.$ctx" 2>/dev/null || return 1
    rm -f "$(site_stamp "$ctx")"
    # exec first, not a redirection on the call: see ensure_site_server.
    # ROUTES_DIR and SKVAR_DIR give it its tenant's routes. The three output
    # dirs are its own, as for the e2e workers (scripts/e2e-workers.sh says
    # why each is needed): sharing src/paraglide is also what made each new
    # site server throw away the compiled modules of those started before it.
    # None of them under .e2e-workers/: the browser loads the paraglide
    # runtime, the generated client nodes and the skvar modules, and Vite
    # refuses paths through a dot-directory — every page failed to hydrate.
    # Paraglide's beside the e2e workers' own, the rest with the tenant's
    # routes (scripts/site-routes.sh).
    local own="$FRONTEND_DIR/e2e-sites/$ctx"
    (exec > "$FRONTEND_DIR/.e2e-workers/site-$ctx.log" 2>&1
     drop_lock
     cd "$FRONTEND_DIR" && \
        ROUTES_DIR="$ROUTES_DIR" SKVAR_DIR="$SKVAR_DIR" ENV_DIR="$env_dir" \
        SVELTEKIT_OUT_DIR="$own/svelte-kit" \
        PARAGLIDE_OUT_DIR="./src/paraglide-site-$ctx" \
        VITE_CACHE_DIR="$own/vite" \
        nohup npx vite \
        --port "$port" --strictPort --mode "site.$ctx" &)

    local waited=0
    while (( waited < 90 )); do
        sleep 5; waited=$((waited + 5))
        site_curl -skfL -o /dev/null --max-time 10 "$origin/" && {
            # Stamped only once it actually answers, and with the pid that ended
            # up on the port rather than the one the subshell forked: `nohup npx
            # vite` is a launcher, and the server is its child.
            printf '%s\n%s\n%s\n%s\n' "$origin" "$(pid_on_port "$port")" "$SKVAR_DIR" "$env_dir" \
                > "$(site_stamp "$ctx")"
            ok "$host answering through nginx (${waited}s)"
            return 0
        }
    done
    # The log rather than a pointer to it: a server that failed to boot says why
    # in its first few lines, and "see this file" is a step nobody takes while
    # reading a summary that already blames the wrong thing.
    warn "$host did not answer in ${waited}s:"
    tail -5 "$FRONTEND_DIR/.e2e-workers/site-$ctx.log" 2>/dev/null | sed 's/^/      /' >&2
    return 1
}

# Close what the BDD stage started: the site servers always, the workers unless
# E2E_STOP_AFTER=0. Does nothing for a run that never started them, so a
# typecheck-only run cannot stop servers someone else is using.
release_servers() {
    (( SERVERS_STARTED_BY_RUN )) || return 0
    SERVERS_STARTED_BY_RUN=0
    info "stopping the site servers this run started"
    stop_site_servers "$FRONTEND_DIR"
    if [[ "$E2E_STOP_AFTER" == "1" ]]; then
        info "stopping worker dev servers"
        "$FRONTEND_DIR/scripts/e2e-workers.sh" stop >/dev/null 2>&1 || true
    fi
}

# Interrupting the run must not cost the user their dev server.
trap 'start_dev_server' INT TERM
trap 'start_dev_server; release_servers' EXIT

# Make the worker sites one layout: their directories' Setting.path now, and
# E2E_LAYOUT for e2e-workers.sh, which serves the layout's base path and skvar
# (ensure_e2e_workers restarts them when the layout changed).
use_layout() {
    local layout="$1" row directory_path
    row="$("$FRONTEND_DIR/scripts/e2e-workers.sh" layout "$layout")" || {
        fail "unknown layout '$layout' in BDD_LAYOUTS"; return 1
    }
    directory_path="$(sed -n 's/^directory_path=//p' <<<"$row")"
    export E2E_LAYOUT="$layout"
    info "layout $layout: the worker directories are at '$directory_path'"
    compose exec -T -e DIRECTORY_PATH="$directory_path" "$BACKEND_SHELL_SERVICE" \
        python manage.py shell < "$FRONTEND_DIR/tests/fixtures/set_worker_directory_path.py" >/dev/null || {
        fail "could not set the worker directories' path for the $layout layout"; return 1
    }
}

# The playwright arguments that choose a layout's scenarios, one per line.
# Every scenario runs on route and proxied; the ones about the welcome page
# (@welcome-page) only where there is one; the ones about the directory page
# (@directory-page) on all three. BDD_GREP narrows each further.
layout_grep_args() {
    local layout="$1" pattern="${BDD_GREP:-}"
    case "$layout" in
        home)
            if [[ -n "$pattern" ]]; then
                printf '%s\n' --grep "(?=.*@directory-page)(?=.*(?:$pattern))"
            else
                printf '%s\n' --grep "@directory-page"
            fi
            ;;
        *)
            [[ -n "$pattern" ]] && printf '%s\n' --grep "$pattern"
            [[ "$layout" == "proxied" ]] && printf '%s\n' --grep-invert "@welcome-page"
            ;;
    esac
    return 0
}

ensure_e2e_workers() {
    # Servers up in another layout serve that layout's base path and skvar.
    local current
    current="$(cat "$FRONTEND_DIR/.e2e-workers/layout" 2>/dev/null)"
    if [[ -n "$current" && "$current" != "${E2E_LAYOUT:-route}" ]]; then
        info "worker dev servers serve the $current layout: restarting them as ${E2E_LAYOUT:-route}"
        "$FRONTEND_DIR/scripts/e2e-workers.sh" stop >/dev/null 2>&1 || true
    fi
    # Reused only if they serve this run's code: workers left up by a run in
    # another checkout — the developer's, or the snapshot worktree — answer
    # just the same, and the scenarios would test that tree instead.
    local i pid foreign=()
    for ((i = 0; i < E2E_WORKERS; i++)); do
        pid="$(pid_on_port "$((${E2E_BASE_PORT:-3300} + i))")"
        [[ -n "$pid" && "$(readlink "/proc/$pid/cwd")" != "$FRONTEND_DIR" ]] && foreign+=("$pid")
    done
    if (( ${#foreign[@]} )); then
        info "stopping ${#foreign[@]} worker dev server(s) running from another checkout"
        kill "${foreign[@]}" 2>/dev/null
        local alive
        for _ in $(seq 100); do
            alive=0
            for pid in "${foreign[@]}"; do kill -0 "$pid" 2>/dev/null && alive=1; done
            (( alive )) || break
            sleep 0.1
        done
    fi
    if e2e_workers_ready; then
        info "reusing $E2E_WORKERS worker dev server(s)"
        return 0
    fi
    info "starting $E2E_WORKERS worker dev server(s) (cold Vite boots take ~30s)..."
    without_lock "$FRONTEND_DIR/scripts/e2e-workers.sh" start "$E2E_WORKERS" || {
        fail "could not start the worker dev servers"; return 1
    }
    # e2e-workers.sh waits on 127.0.0.1:<port>; nginx needs a moment longer to
    # route to a server that has only just begun answering.
    local waited=0
    while (( waited < 60 )); do
        e2e_workers_ready && { ok "worker dev servers answering through nginx"; return 0; }
        sleep 5; waited=$((waited + 5))
    done
    fail "worker dev servers did not answer through nginx in ${waited}s"
    "$FRONTEND_DIR/scripts/e2e-workers.sh" status || true
    return 1
}

# --- Suites ------------------------------------------------------------------
suite_typecheck() {
    local ctx="${1:-$SITE_CONTEXT}" out count baseline
    baseline="$(typecheck_baseline "$ctx")"
    [[ "$baseline" =~ ^[0-9]+$ ]] || { fail "no typecheck baseline for $ctx"; return 1; }
    (cd "$FRONTEND_DIR" && npx svelte-kit sync >/dev/null 2>&1)
    # The messages are generated too, by the Vite plugin, so a checkout no dev
    # server has run in — the snapshot worktree, fresh — has none, and every
    # `$msgs` import fails: 369 errors against 119. Same options as the plugin.
    (cd "$FRONTEND_DIR" && npx @inlang/paraglide-js compile --silent --project ./project.inlang \
        --outdir "${PARAGLIDE_OUT_DIR:-./src/paraglide}" --strategy baseLocale >/dev/null 2>&1)
    # --output machine keeps the summary line stable; svelte-check otherwise
    # switches to a human summary ("found N errors") when attached to a TTY.
    out=$(cd "$FRONTEND_DIR" && npx svelte-check --output machine --threshold error 2>&1)

    # Machine format: "... COMPLETED <n> FILES <n> ERRORS <n> WARNINGS ..."
    count=$(printf '%s\n' "$out" | sed -nE 's/.*COMPLETED [0-9]+ FILES ([0-9]+) ERRORS.*/\1/p' | tail -1)
    # Human fallback: "svelte-check found N errors and M warnings in K files"
    [[ -z "$count" ]] && count=$(printf '%s\n' "$out" \
        | sed -nE 's/.*found ([0-9]+) error.*/\1/p' | tail -1)
    # No errors at all still needs a number.
    [[ -z "$count" ]] && printf '%s\n' "$out" | grep -qiE 'found no errors|0 errors' && count=0

    if [[ -z "$count" ]]; then
        printf '%s\n' "$out" | tail -8
        fail "could not parse svelte-check output"; return 1
    fi
    info "svelte-check errors: $count (baseline $baseline for $ctx)"
    if (( count > baseline )); then
        # Only the errors in files this site owns are worth printing: the
        # backlog is long, and the new ones are what the reader needs.
        local owned
        owned=$(printf '%s\n' "$out" | grep -F ' ERROR "src/routes/(skvar)/')
        if [[ -n "$owned" ]]; then
            info "errors in files $ctx owns:"
            printf '%s\n' "$owned"
        else
            info "no error in files $ctx owns; the first 20 of all:"
            printf '%s\n' "$out" | grep -E 'ERROR' | head -20
        fi
        warn "error count rose above the baseline for $ctx"
        return 1
    fi
    (( count < baseline )) && \
        info "below baseline — consider lowering TYPECHECK_BASELINE_$ctx to $count in scripts/typecheck-baselines.conf"
    return 0
}

# BASE_PATH= for the browser project's sake, not the unit project's.
#
# vitest's browser runner connects to the server root while kit serves the app
# under paths.base, so on a context whose env file sets BASE_PATH (today only
# unipa) every .svelte.test.ts file dies on "Failed to connect to the browser
# session within the timeout". The run then *passes*: the unit files are green
# and the browser files are simply absent from the totals — 22 of 27 collected,
# with nothing in the summary saying which five went missing.
#
# Emptying it costs the unit project nothing, because the unit project runs a
# second time under /annuaire (below), so each of its tests holds at a root and
# at a base path. scripts/typecheck-baselines.sh still exercises the real one
# per site.
#
# $1 = all runs the whole suite; $1 = own only the tests the checked-out skvar
# branch carries (scripts/skvar-tests.sh). The rest give the same answer on
# every tenant, so the first site's stage runs everything and the others their
# own tests alone. Returning early when there are none matters: vitest given no
# file filter runs every file.
#
# Under xvfb when it is available: headless Firefox has no WebGL2 without a
# display, and a component that mounts a MapLibre map never starts there.
suite_unit() {
    local own runner
    read -ra runner <<< "$(unit_runner)"
    if [[ "${1:-all}" == "all" ]]; then
        (cd "$FRONTEND_DIR" && BASE_PATH= "${runner[@]}") || return 1
        # A second pass of the unit project alone, under a base path: a test that
        # builds a URL must hold at a domain root and under /annuaire, and the
        # pass above only ever sees the first.
        (cd "$FRONTEND_DIR" && BASE_PATH=/annuaire "${runner[@]}" --project unit)
        return
    fi
    own="$(cd "$FRONTEND_DIR" && scripts/skvar-tests.sh)" || return 1
    [[ -z "$own" ]] && { info "no tests of its own on this branch"; return 0; }
    local files
    mapfile -t files <<< "$own"
    (cd "$FRONTEND_DIR" && BASE_PATH= "${runner[@]}" "${files[@]}")
}

suite_backend() {
    ensure_stack || return 1
    # Two pytest sessions share one test database: the second cannot create
    # it, and every test after errors on the failed setup (1616 ERRORs, one
    # cause). An interrupted run leaves its pytest running in the container,
    # since stopping `compose exec` does not stop what it started.
    local running status=0
    running="$(compose_scoped pytest-running.sh "$BACKEND_TEST_SERVICE")" || status=$?
    if [[ $status -eq 2 ]]; then
        fail "could not tell whether a pytest session is already running"
        return 1
    fi
    if [[ $status -eq 0 ]]; then
        warn "a pytest session is already running in the $BACKEND_TEST_SERVICE container:"
        printf '      %s\n' "$running" >&2
        warn "wait for it, or stop it: docker compose exec $BACKEND_TEST_SERVICE pkill -f 'python -m pytest'"
        return 1
    fi
    # PYTEST_ARGS lets you narrow the run, e.g. PYTEST_ARGS='-m "not integration"'
    # shellcheck disable=SC2086
    compose exec -T -w "$BACKEND_WORKDIR" "$BACKEND_TEST_SERVICE" \
        python -m pytest -q -p no:warnings ${PYTEST_ARGS:-}
}

suite_bdd() {
    # The worker servers render the checkout's skvar, and the scenarios are
    # written against SITE_CONTEXT's. A bdd run on its own would otherwise test
    # whichever site the checkout was on — in a snapshot, the developer's.
    switch_context "$SITE_CONTEXT" 0 || return 1
    ensure_stack || return 1
    if [[ "$SEED_BDD_USERS" == "1" ]]; then
        info "seeding per-role test users"
        if ! compose exec -T "$BACKEND_SHELL_SERVICE" python manage.py shell \
                < "$FRONTEND_DIR/tests/fixtures/seed_test_users.py" >/dev/null 2>&1; then
            warn "could not seed test users; role-based scenarios may fail"
        fi
    fi
    stop_dev_server
    SERVERS_STARTED_BY_RUN=1
    # Leftover site servers (from a run that was killed, or one started with
    # E2E_STOP_AFTER=0) are stopped, not reused: every run measures servers
    # that booted for it.
    stop_site_servers "$FRONTEND_DIR"
    # The specs under .features-gen are generated from features/*.feature and are
    # not in git, so a fresh checkout has none and Playwright reports "No tests
    # found". Regenerating is also what picks up edits to the feature files.
    (cd "$FRONTEND_DIR" && npx bddgen) || return 1
    local rc=0
    # Under xvfb when it is available, because the firefox-cropper project needs
    # a display to get WebGL at all.
    #
    # Headless Chromium ships its own software renderer; headless Firefox does
    # not, and without one MapLibre throws while the entry page hydrates. The
    # page then renders but never becomes interactive — the edit-mode switch
    # stays aria-checked="false" — so every scenario fails on a missing control
    # rather than on anything it was written to check. Chromium is unaffected by
    # running under a display, so this is applied to the whole run rather than
    # to one project.
    # BDD_PROJECT narrows the run to one playwright project (chromium,
    # chromium-serial, firefox-cropper, specs, sites-<tenant>...). The shape a
    # scenario runs in is not a project but a LAYOUT of the worker sites, below.
    local project_args=()
    [[ -n "${BDD_PROJECT:-}" ]] && project_args=(--project "$BDD_PROJECT")
    # BDD_GREP narrows it to the scenarios whose title matches, for the same
    # purpose: the worker servers serve the snapshot, so a playwright run of
    # one feature from the working tree would test the last run's code. It is
    # joined to each layout's own filter in layout_grep_args.

    # No tee of its own: the whole run, this stage included, is already written
    # to the run log (see "Run log" below the argument parsing).
    local runner=(npx playwright test)
    if command -v xvfb-run >/dev/null 2>&1; then
        runner=(xvfb-run -a npx playwright test)
    else
        warn "xvfb-run not found; Firefox scenarios will fail without a display"
        info "install it with: sudo apt-get install xvfb"
    fi
    # A phase or a layout BDD_GREP matches nothing in has not failed.
    [[ -n "${BDD_GREP:-}" ]] && project_args+=(--pass-with-no-tests)

    # Two phases, never at once (PLAYWRIGHT_PHASE in playwright.config.ts): the
    # worker projects with the worker servers up, then the site projects with
    # the site servers up. Together, a site server starved under eight worker
    # Vites and their browsers and missed requireSite's 15s budget.
    # BDD_PROJECT names one project, so it runs the phase that project is in.
    local run_workers=1 run_sites=1
    # Each playwright run keeps its traces, page snapshots and report in a folder of
    # its own beside the run log (PLAYWRIGHT_ARTIFACTS in playwright.config.ts):
    # playwright empties its output folder when it starts, so runs sharing one
    # erased each other's failures.
    local artifacts="${RUN_LOG:+${RUN_LOG%.log}}"
    artifacts="${artifacts:-$FRONTEND_DIR/test-results/run-$(date +%Y%m%d-%H%M%S)}"
    failed_run() {
        info "why it failed: pnpm exec playwright show-report $1/report"
        info "traces and page snapshots: $1/test-results"
    }
    if [[ -n "${BDD_PROJECT:-}" ]]; then
        if [[ "$BDD_PROJECT" == sites* ]]; then run_workers=0; else run_sites=0; fi
    fi

    if (( run_workers )); then
        local layout layout_args
        for layout in $BDD_LAYOUTS; do
            if use_layout "$layout" && ensure_e2e_workers; then
                mapfile -t layout_args < <(layout_grep_args "$layout")
                info "playwright: every project but the site ones, on the $layout layout"
                (cd "$FRONTEND_DIR" && PLAYWRIGHT_PHASE=workers PLAYWRIGHT_ARTIFACTS="$artifacts/$layout" \
                    "${runner[@]}" "${project_args[@]}" "${layout_args[@]}") || { rc=$?; failed_run "$artifacts/$layout"; }
            else
                rc=1
            fi
        done
        # Idle from here on: stopped now, so the site servers have the box.
        if (( run_sites )) && [[ "$E2E_STOP_AFTER" == "1" ]]; then
            info "stopping worker dev servers"
            "$FRONTEND_DIR/scripts/e2e-workers.sh" stop >/dev/null 2>&1 || true
        fi
    fi

    if (( run_sites )); then
        if sites_project_hosts | grep -qxF "$WP_SITE" && ! ensure_wordpress; then
            record "bdd sites (wordpress)" fail 0
            rc=1
        fi
        # The `sites` project browses the real dev.<site> hostname, not a worker
        # origin, so the worker servers do not cover it. Started before
        # Playwright because a 502 here reads as a broken page.
        # Every tenant the sites project names, not just one: with a single server
        # the specs for the other site skipped, so a "full" run quietly omitted them.
        if [[ "$E2E_STOP_DEV_SERVER" == "0" ]] && ! ensure_all_site_servers; then
            fail "site specs not run: their servers could not be set up (see above)"
            record "bdd sites (setup)" fail 0
            rc=1
        else
            info "playwright: the site projects"
            (cd "$FRONTEND_DIR" && PLAYWRIGHT_PHASE=sites PLAYWRIGHT_ARTIFACTS="$artifacts/sites" \
                "${runner[@]}" "${project_args[@]}") || { rc=$?; failed_run "$artifacts/sites"; }
        fi
    fi
    release_servers
    start_dev_server
    return "$rc"
}

# --- Sites -------------------------------------------------------------------
# Every dev.yml context, in the order that file lists them.
all_contexts() { "${YQ:-yq}" -r '.contexts[].name' "$FRONTEND_DIR/dev.yml" 2>/dev/null; }

# The context a name refers to, by its dev.yml name ("lyon3") or by the hostname
# it serves ("dev.santelyon3.fr"). Both are how people refer to a site — the
# short name is what dev.sh takes, the hostname is what you type in a browser —
# and requiring the one the config happens to key on is a rule nobody remembers.
# Prints the context name, or nothing if it matches neither.
resolve_context() {
    "${YQ:-yq}" -r \
        ".contexts[] | select(.name == \"$1\" or .env_file == \".env.$1\") | .name" \
        "$FRONTEND_DIR/dev.yml" 2>/dev/null | head -1
}

# --- Argument parsing --------------------------------------------------------
# An argument is a suite (typecheck, unit, …) or a site (lyon3,
# dev.santelyon3.fr). Naming sites narrows which tenants the site-dependent
# stages run against; naming none means all of them, because a script called
# test-all that quietly covers one tenant is not testing all.
SUITES=()
CONTEXTS=()
for arg in "$@"; do
    case "$arg" in
        --list)
            printf 'suites: %s\n' "${ALL_SUITES[*]}"
            printf 'sites:  %s\n' "$(all_contexts | tr '\n' ' ')"
            exit 0
            ;;
        -h|--help) usage; exit 0 ;;
        -*) usage; exit 1 ;;
        *)
            resolved="$(resolve_context "$arg")"
            if [[ -n "$resolved" ]]; then
                CONTEXTS+=("$resolved")
            else
                SUITES+=("$arg")
            fi
            ;;
    esac
done
[[ ${#SUITES[@]} -eq 0 ]] && SUITES=("${ALL_SUITES[@]}")
# No site named: every tenant. Each has its own skvar branch, and a test that
# imports a page only one tenant carries is skipped on the others — so a run
# that visits one context has genuinely not run those tests.
if [[ ${#CONTEXTS[@]} -eq 0 ]]; then
    mapfile -t CONTEXTS < <(all_contexts)
fi
[[ ${#CONTEXTS[@]} -eq 0 ]] && { fail "no contexts found in dev.yml"; exit 1; }

# --- Snapshot ----------------------------------------------------------------
# The run tests the working tree as it is now, and runs it elsewhere: a
# snapshot of every file (snapshot-tree.sh), checked out in a worktree beside
# this one (test-worktree.sh). The checkout is then free for other work while
# the run goes — its branch switches, generated files and servers are the
# worktree's — and a green run names exactly the code it passed
# (refs/test-all/last), however the tree has moved on since.
#
# Then this script hands over to the snapshot's own copy, so the run is that
# code throughout, this file included. The same process, so it keeps the lock;
# its log stays in this checkout's logs/, where `tail -f` looks for it.
#
# TEST_ALL_IN_PLACE=1 runs on the checkout itself, as before.
if [[ -z "${TEST_ALL_SNAPSHOT:-}" && "${TEST_ALL_IN_PLACE:-0}" != "1" ]]; then
    TEST_WORKTREE="${TEST_WORKTREE:-$FRONTEND_DIR-test}"
    snapshot_vars="$(cd "$FRONTEND_DIR" && scripts/snapshot-tree.sh)" \
        || { fail "could not snapshot the working tree"; exit 1; }
    eval "$snapshot_vars"
    # Kept alive by a ref, and findable: `git diff HEAD test-all/last` is what
    # this run tests on top of HEAD.
    git -C "$FRONTEND_DIR" update-ref refs/test-all/last "$SNAPSHOT"
    [[ -n "$SKVAR_SNAPSHOT" ]] && \
        git -C "$FRONTEND_DIR/src/routes/(skvar)" update-ref refs/test-all/last "$SKVAR_SNAPSHOT"
    printf 'snapshot %s, in %s\n' "$(git -C "$FRONTEND_DIR" rev-parse --short "$SNAPSHOT")" "$TEST_WORKTREE"
    (cd "$FRONTEND_DIR" && scripts/test-worktree.sh "$TEST_WORKTREE" "$SNAPSHOT" "$SKVAR_SNAPSHOT") \
        || { fail "could not prepare the worktree $TEST_WORKTREE"; exit 1; }
    export TEST_ALL_SNAPSHOT="$SNAPSHOT" TEST_ALL_SKVAR_SNAPSHOT="$SKVAR_SNAPSHOT" \
        TEST_ALL_SKVAR_BRANCH="$SKVAR_BRANCH" TEST_ALL_LOCK_FD="${LOCK_FD:-}" \
        TEST_ALL_LOG_DIR="${TEST_ALL_LOG_DIR:-$FRONTEND_DIR/logs}" TEST_ALL_CHECKOUT="$FRONTEND_DIR"
    exec env FRONTEND_DIR="$TEST_WORKTREE" "$TEST_WORKTREE/scripts/test-all.sh" "$@"
fi

# --- Run log -----------------------------------------------------------------
# Every run is written to a file as it is printed, every stage of it, so a run
# can be followed live from another terminal (or by Claude) with
#
#     tail -f logs/test-all-latest.log
#
# and read afterwards. Without it the unit and backend output, and every
# duration, went to the terminal and nowhere else.
#
# TEE_LOG=path picks the file; TEE_LOG= (empty) turns logging off. The terminal
# keeps its colours (FORCE_COLOR, since the tools now write into a pipe and
# would otherwise drop them); the file gets them stripped, because escape
# sequences break every grep you would run over it.
RUN_LOG="${TEE_LOG-${TEST_ALL_LOG_DIR:-logs}/test-all-$(date +%Y%m%d-%H%M%S).log}"
if [[ -n "$RUN_LOG" ]]; then
    [[ "$RUN_LOG" == /* ]] || RUN_LOG="$FRONTEND_DIR/$RUN_LOG"
    RUN_LOG_DIR="$(dirname "$RUN_LOG")"
    mkdir -p "$RUN_LOG_DIR"
    if [[ -z "${TEE_LOG+set}" ]]; then
        # Keep the last 20 runs, each log with its playwright artifacts; only this
        # script's own files are touched.
        ls -1t "$RUN_LOG_DIR"/test-all-2*.log 2>/dev/null | tail -n +20 | while IFS= read -r old; do
            rm -rf -- "$old" "${old%.log}"
        done
        ln -sfn "$(basename "$RUN_LOG")" "$RUN_LOG_DIR/test-all-latest.log"
    fi
    export FORCE_COLOR=1
    exec > >(tee >(sed -u -E 's/\x1b\[[0-9;?]*[A-Za-z]//g' > "$RUN_LOG")) 2>&1
    RUN_LOG_PID=$!
    info "logging this run to ${RUN_LOG#"$FRONTEND_DIR"/}"

    # tee runs beside the script, so without this the shell could exit first
    # and give the prompt back above the summary's last lines. On EXIT only,
    # after start_dev_server has printed: INT and TERM keep their trap from
    # above, since the run carries on after them and still needs its output.
    #
    # Bounded, not a bare `wait`: tee only ends once EVERY copy of its pipe is
    # closed, and a background process that inherits one (the site servers
    # did, see ensure_site_server) would otherwise hold the run open forever
    # after its summary. tee writes each line as it reads it, so giving up
    # after 5s loses nothing already printed.
    finish_run_log() {
        exec >&- 2>&-
        local _
        for _ in {1..50}; do
            kill -0 "$RUN_LOG_PID" 2>/dev/null || return 0
            sleep 0.1
        done
    }
    trap 'start_dev_server; release_servers; finish_run_log' EXIT
fi

# --- Run ---------------------------------------------------------------------
TOTAL_START=$SECONDS
printf '%sRunning tests%s\n' "$BOLD" "$NC"
info "frontend: $FRONTEND_DIR"
if [[ -n "${TEST_ALL_SNAPSHOT:-}" ]]; then
    snap_short="$(git -C "$FRONTEND_DIR" rev-parse --short "$TEST_ALL_SNAPSHOT")"
    # snapshot-tree.sh hands back HEAD itself when nothing had changed.
    if git -C "$FRONTEND_DIR" log -1 --format=%s "$TEST_ALL_SNAPSHOT" | grep -q '^test-all snapshot '; then
        info "code:     snapshot $snap_short = HEAD $(git -C "$FRONTEND_DIR" rev-parse --short "$TEST_ALL_SNAPSHOT^") + $(git -C "$FRONTEND_DIR" diff --name-only "$TEST_ALL_SNAPSHOT^" "$TEST_ALL_SNAPSHOT" | wc -l) changed file(s)"
    else
        info "code:     commit $snap_short, nothing uncommitted"
    fi
fi
info "backend:  $BACKEND_DIR"

info "sites:    ${CONTEXTS[*]}"

# What an earlier run left behind (its site servers, and the test-all that
# started them when that was killed) is memory this run is about to need.
# Everything this run starts shares its session, so only the rest is stopped.
reap_leftover_test_servers "$(ps -o sid= -p $$ | tr -d ' ')"

# Staging runs on this machine too, and a test run has no use for it: about
# 6 GB that the browsers and the dev backend can use. Stopped here, and left
# stopped when the run ends: whoever needs staging back starts it, with
# `./scripts/free-machine.sh start staging`. TEST_ALL_STOP_STAGING is ask (the
# default: asks on a terminal, does nothing without one), yes or no.
stop_staging_args=()
case "${TEST_ALL_STOP_STAGING:-ask}" in
    yes) stop_staging_args=(--yes) ;;
    no) stop_staging_args=(--no) ;;
esac
"$FRONTEND_DIR/scripts/free-machine.sh" stop staging "${stop_staging_args[@]}"

# Which stages depend on the tenant that is checked out.
#
# Only `unit`. src/lib/santelyon3-contact-load.test.ts imports a page from the
# skvar submodule, which is one branch per tenant; on a tenant whose branch
# lacks that page the suite skips, so running unit once covers those tests on
# one tenant and silently not on the others. Vitest reads the .env symlink, so
# moving the checkout is all it takes — no server, nothing to wait for.
#
# `bdd` is deliberately *not* per-tenant, though it looks like it should be:
#
#   * its scenarios browse the per-worker origins w0-w3.dev.medica.im, whose
#     servers are built from a fixed template (E2E_TEMPLATE_ENV in
#     e2e-workers.sh) into their own .env.test.wN files. Those do not follow
#     the checkout, so looping would rerun identical scenarios five times.
#   * its `sites` project names the tenant each spec is about
#     (tests/sites/sites.ts) and skips when that site is not being served, so
#     it already covers what a loop would have covered.
#
# Looping it therefore bought nothing and cost a dev-server restart per tenant
# — and, worse, tore down the site server the `sites` specs were mid-way
# through using. typecheck and backend are single-pass too: the backend has no
# tenant, and svelte-check is judged against one error baseline that cannot
# mean anything across five submodule branches at once.
# typecheck is per-site for the same reason unit is: each context checks out its
# own skvar branch, so a single run measures one tenant's routes and says
# nothing about the others.
suite_is_per_site() { [[ "$1" == "unit" || "$1" == "typecheck" ]]; }

# Point the checkout at a context: dev.sh switches the skvar branch and the .env
# symlink together, which is what makes the per-tenant stages test that tenant
# rather than the last one someone happened to leave checked out.
#
# --restart because it also brings that site's dev server up, which the `sites`
# specs need; ensure_site_server below is then a no-op for the context already
# running.
#
# `with_server` decides how much of dev.sh's work is needed. Only the bdd stage
# browses the site; unit merely imports files, so it needs the checkout moved
# and nothing listening. That distinction matters: dev.sh refuses to start while
# another site server is up (it would serve the route manifest of the branch it
# booted with), so starting one per tenant in a loop means stopping and starting
# five servers to run five vitest passes that never make a request.
switch_context() {
    local ctx="$1" with_server="${2:-0}" host waited=0
    host="$(SITE_CONTEXT="$ctx" site_host)"

    if [[ "$with_server" == "0" ]]; then
        # Checkout only: move the skvar branch and the .env symlink, leaving any
        # running server alone. `dev.sh --checkout` would be the natural home
        # for this, but it has no such flag, so the two moves are done here —
        # deliberately the same two dev.sh makes, and no more.
        local branch env_file
        branch="$("${YQ:-yq}" -r ".contexts[] | select(.name == \"$ctx\") | .development_skvar_branch" \
            "$FRONTEND_DIR/dev.yml" 2>/dev/null)"
        env_file="$("${YQ:-yq}" -r ".contexts[] | select(.name == \"$ctx\") | .env_file" \
            "$FRONTEND_DIR/dev.yml" 2>/dev/null)"
        [[ -z "$branch" || -z "$env_file" ]] && { warn "no dev.yml entry for $ctx"; return 1; }

        # In the snapshot worktree, detached: a branch can be checked out in one
        # worktree only, and the developer's submodule holds one. The branch the
        # snapshot was taken on is its snapshot, uncommitted edits included.
        local target=("$branch")
        if [[ -n "${TEST_ALL_SNAPSHOT:-}" ]]; then
            target=(--detach "$branch")
            [[ "$branch" == "${TEST_ALL_SKVAR_BRANCH:-}" && -n "${TEST_ALL_SKVAR_SNAPSHOT:-}" ]] \
                && target=(--detach "$TEST_ALL_SKVAR_SNAPSHOT")
        fi
        if ! git -C "$FRONTEND_DIR/src/routes/(skvar)" checkout -q "${target[@]}" 2>/dev/null; then
            warn "could not check out $branch in the skvar submodule"
            return 1
        fi
        ln -sfn "$env_file" "$FRONTEND_DIR/.env"
        info "checked out $ctx ($branch)"

        # A site dev server left running is not inert while this loop moves the
        # checkout under it: Vite watches .env, sees it change, restarts, and
        # dev.sh's own restore puts *its* branch and symlink back — so the run
        # silently tests that tenant several times over and finishes with the
        # checkout on a site nobody asked for. That is worse than a failure,
        # because every pass is green and the summary names five tenants that
        # were never actually tested.
        #
        # Settling first, then verifying, is what makes that detectable: the
        # revert takes a moment, so an immediate check would read the value this
        # function just wrote and confirm its own work.
        sleep 2
        local now_host
        now_host="$(current_env_host)"
        if [[ "$now_host" != "$host" ]]; then
            local stray
            stray="$(pgrep -f "vite\.js .*--port 301[0-9]( |$)" 2>/dev/null | head -1)"
            warn "the checkout moved back to ${now_host:-unknown} while switching to $ctx"
            [[ -n "$stray" ]] && \
                warn "a site dev server (pid $stray) is watching .env; stop it: kill $stray"
            return 1
        fi
        return 0
    fi

    [[ "$host" == "$(current_env_host)" ]] \
        && curl -skfL -o /dev/null --max-time 5 "$(site_origin "$host")/" 2>/dev/null \
        && { info "already serving $ctx"; return 0; }

    info "starting the $ctx dev server"
    mkdir -p "$FRONTEND_DIR/.e2e-workers"
    # Backgrounded, and waited for by polling. dev.sh ends in `exec vite`, so it
    # *becomes* the dev server and never returns — calling it synchronously
    # hangs the run forever, with the site up and healthy and nothing to show
    # for it.
    # exec first, not a redirection on the call: see ensure_site_server.
    (exec > "$FRONTEND_DIR/.e2e-workers/site-$ctx.log" 2>&1
     drop_lock
     cd "$FRONTEND_DIR" && nohup ./scripts/dev.sh --restart "$ctx" &)

    while (( waited < 120 )); do
        sleep 3; waited=$((waited + 3))
        if [[ "$(current_env_host)" == "$host" ]] \
           && curl -skfL -o /dev/null --max-time 5 "$(site_origin "$host")/" 2>/dev/null; then
            ok "$ctx ready (${waited}s)"
            return 0
        fi
    done
    warn "$ctx did not come up in ${waited}s; see .e2e-workers/site-$ctx.log"
    return 1
}

# A site's origin, scheme included, from its own .env: dev.santelyon3.fr is
# https and dev.annuaire.medica.im is http, so a hardcoded scheme polls an
# origin that will never answer and times out on half the tenants.
site_origin() {
    local origin
    origin="$(sed -n 's/^PUBLIC_ORIGIN="\?\([^"]*\)"\?/\1/p' \
        "$FRONTEND_DIR/.env.$1" 2>/dev/null | head -1)"
    printf '%s' "${origin:-https://$1}"
}

# The hostname the .env symlink currently points at, i.e. which tenant is
# checked out right now.
current_env_host() {
    local target
    target="$(readlink -f "$FRONTEND_DIR/.env" 2>/dev/null)"
    [[ -n "$target" ]] && basename "$target" | sed 's/^\.env\.//'
}

for suite in "${SUITES[@]}"; do
    case "$suite" in
        typecheck|unit|backend|bdd) ;;
        *) fail "unknown suite: $suite (see --list)"; exit 1 ;;
    esac
done

# Which site the `sites` specs are served from, fixed before the per-tenant loop
# runs. That loop used to assign SITE_CONTEXT per iteration, which left it
# pointing at whichever tenant happened to be last — so bdd then started
# *sandbox* and every spec that browses lyon3 or annuaire failed on a 502, two
# minutes at a time. The loop only needs the checkout moved; it has no business
# deciding which site gets a server.
SITES_CONTEXT="$SITE_CONTEXT"

for suite in "${SUITES[@]}"; do
    if suite_is_per_site "$suite"; then
        # The whole unit suite with the first site, each tenant's own tests after.
        unit_scope=all
        for ctx in "${CONTEXTS[@]}"; do
            # Checkout only (second arg 0): unit imports files, it does not
            # browse, so no server is started and none is torn down.
            switch_context "$ctx" 0 \
                || { record "$suite ($ctx)" fail 0; continue; }
            case "$suite" in
                unit) [[ "$SKIP_FRONTEND" == "1" ]] || {
                        run_suite "unit ($ctx)" suite_unit "$unit_scope"
                        unit_scope=own
                    } ;;
                typecheck) [[ "$SKIP_FRONTEND" == "1" ]] || run_suite "typecheck ($ctx)" suite_typecheck "$ctx" ;;
                *) fail "no per-site handler for suite: $suite"; record "$suite ($ctx)" fail 0 ;;
            esac
        done
        # Put the checkout back where the sites specs expect it, so a bdd stage
        # after unit is not left on the last tenant of the loop.
        SITE_CONTEXT="$SITES_CONTEXT"
        switch_context "$SITES_CONTEXT" 0 || true
    else
        case "$suite" in
            backend)   [[ "$SKIP_BACKEND"  == "1" ]] || run_suite backend suite_backend ;;
            bdd)       [[ "$SKIP_FRONTEND" == "1" ]] || run_suite bdd suite_bdd ;;
            # Every suite must be handled here or in the per-site branch above.
            # A name that falls through matches nothing, runs nothing, and
            # reports nothing — the summary simply omits it, which reads as a
            # suite that passed rather than one that never ran.
            *) fail "no handler for suite: $suite"; record "$suite" fail 0 ;;
        esac
    fi
done

# --- Summary -----------------------------------------------------------------
printf '\n%s==> Summary%s\n' "$BOLD" "$NC"
exit_code=0
for i in "${!RESULT_NAMES[@]}"; do
    if [[ "${RESULT_STATES[$i]}" == "pass" ]]; then
        printf '  %sPASS%s  %-10s %ss\n' "$GREEN" "$NC" "${RESULT_NAMES[$i]}" "${RESULT_TIMES[$i]}"
    else
        printf '  %sFAIL%s  %-10s %ss\n' "$RED" "$NC" "${RESULT_NAMES[$i]}" "${RESULT_TIMES[$i]}"
        exit_code=1
    fi
done
printf '  %stotal %ss%s\n' "$DIM" "$((SECONDS - TOTAL_START))" "$NC"

# A green snapshot run is what scripts/commit-tested.sh commits, and its note
# says how much it vouches for: full only when every suite ran on every site,
# nothing skipped.
if [[ -n "${TEST_ALL_SNAPSHOT:-}" && "$exit_code" == 0 && ${#RESULT_NAMES[@]} -gt 0 ]]; then
    sorted() { printf '%s\n' "$@" | sort | tr '\n' ' '; }
    coverage="partial: ${SUITES[*]} on ${CONTEXTS[*]}"
    if [[ "$(sorted "${SUITES[@]}")" == "$(sorted "${ALL_SUITES[@]}")" \
          && "$(sorted "${CONTEXTS[@]}")" == "$(sorted $(all_contexts))" \
          && "$SKIP_BACKEND$SKIP_FRONTEND" == "00" \
          && -z "${BDD_PROJECT:-}${BDD_GREP:-}" ]]; then
        coverage="full"
    fi
    git -C "$FRONTEND_DIR" update-ref --create-reflog -m "test-all passed ($coverage)" \
        refs/test-all/passed "$TEST_ALL_SNAPSHOT"
    [[ -n "${TEST_ALL_SKVAR_SNAPSHOT:-}" ]] && \
        git -C "$FRONTEND_DIR/src/routes/(skvar)" update-ref --create-reflog -m "test-all passed ($coverage)" \
            refs/test-all/passed "$TEST_ALL_SKVAR_SNAPSHOT"
    printf '  %sgreen (%s): scripts/commit-tested.sh commits exactly this code%s\n' "$GREEN" "$coverage" "$NC"
fi
exit "$exit_code"
