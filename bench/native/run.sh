#!/bin/bash
# run.sh <name=program>...: fifteen rounds after one to warm up, in turn, one JSON line each.
set -e
cd "$(dirname "$0")"
clang -O2 -Wno-deprecated-declarations -framework CoreGraphics -framework CoreFoundation meter.c -o /tmp/meter
for round in $(seq 0 ${ROUNDS:-15}); do
  for app in "$@"; do
    line=$(/tmp/meter 5 "${app#*=}") || line="{\"failed\":true}"
    echo "$round ${app%%=*} $line"
    sleep 0.5
  done
done
