#!/bin/bash
# 5-frame / chunk test render inside a private user+network namespace (same
# reason as stills-netns.sh: the egress gateway makes Remotion's port probe
# think ports 3000-3100 are taken; in a fresh netns only loopback exists,
# the probe passes, and the bundle is served on 127.0.0.1).
# Usage: scripts/frames-netns.sh <bundleDir> <framesDir> <frames "a-b"> [compId]
set -e
BUNDLE="$1"; FRAMESDIR="$2"; RANGE="$3"; COMP="${4:-HindenburgShort}"
export TEMP=/home/hatch/workspace/hindenburg-short/remotion/tmp/remotion-tmp TMP=/home/hatch/workspace/hindenburg-short/remotion/tmp/remotion-tmp REMOTION_TMP=/home/hatch/workspace/hindenburg-short/remotion/tmp/remotion-tmp
export CHROME_BIN=/home/hatch/workspace/vasa-short/tmp/chrome/chrome-headless-shell-linux64/chrome-headless-shell
unshare -U -n --map-root-user bash -c '
ip link set lo up
python3 -m http.server 8931 --bind 127.0.0.1 --directory "$0" >/tmp/http8931.log 2>&1 &
SRV=$!
sleep 1
SERVE_URL=http://127.0.0.1:8931 node scripts/render-frames.mjs "$1" "$2" "$3"
kill $SRV
' "$BUNDLE" "$FRAMESDIR" "$RANGE" "$COMP"
