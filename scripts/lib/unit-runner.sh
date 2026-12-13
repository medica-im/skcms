#!/usr/bin/env bash
# The vitest command of the unit phase, printed as words: sourced by test-all.sh
# and tested by src/lib/unit-runner.test.ts.
#
# A limit, because vitest has none for a browser page that stalls: the unit phase of
# 2026-12-13 sat silent for 40 minutes. A healthy phase takes about 75 seconds.
#
# The verbose reporter, because the default one prints no file before the end, so a
# stalled run's log could not say what it was waiting for.
#
#   UNIT_TIMEOUT   seconds before the phase is stopped (default 600)
#   UNIT_HAS_XVFB  1/0 to say whether xvfb-run exists; unset, it is looked for

unit_runner() {
    local has_xvfb="${UNIT_HAS_XVFB:-}"
    if [[ -z "$has_xvfb" ]]; then
        command -v xvfb-run >/dev/null 2>&1 && has_xvfb=1 || has_xvfb=0
    fi
    local words=(timeout --kill-after=30 "${UNIT_TIMEOUT:-600}")
    [[ "$has_xvfb" == "1" ]] && words+=(xvfb-run -a)
    words+=(npx vitest run --reporter=verbose)
    printf '%s ' "${words[@]}" "$@"
    echo
}
