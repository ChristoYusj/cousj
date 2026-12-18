#!/usr/bin/env bash
# `date -u +%u` answers $STUB_WEEKDAY (default 1, a Monday); every other call is the real date.
if [[ "$*" == "-u +%u" ]]; then echo "${STUB_WEEKDAY:-1}"; else exec /usr/bin/date "$@"; fi
